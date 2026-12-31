import { transact } from "@phylopic/source-client"
import { randomUUID } from "node:crypto"
import { HTTPError } from "~/http/HTTPError"
import { parseFields } from "~/http/parse"
import type { Change } from "~/records/records"
import type SourceClient from "~/source/SourceClient"
import { ChangeTracker } from "./ChangeTracker"
import { OperationLog } from "./OperationLog"

const OPTION_FIELDS = ["dryRun", "reason", "sources"] as const

export type Plan = Readonly<{
    /** Changes to storage and other services, made after the operation is logged and before it is committed. */
    apply?: () => Promise<void>
    /** Changes that `ChangeTracker` cannot see yet, because `apply` makes them. */
    changes?: readonly Change[]
    /** Runs after the operation is committed, so it cannot fail it. Returns warnings. */
    followUp?: () => Promise<readonly string[]>
    result?: unknown
}>

export type OperationResponse = Readonly<{
    changes: readonly Change[]
    dryRun: boolean
    /** Absent for a dry run. */
    operationID?: string
    result: unknown
    warnings: readonly string[]
}>

class DryRun {
    constructor(readonly response: OperationResponse) {}
}

/** Splits the options that every write accepts from the fields of a particular operation. */
export const parseOperation = <K extends string>(body: unknown, fields: readonly K[]) => {
    const { dryRun, reason, sources, ...rest } = parseFields<K | (typeof OPTION_FIELDS)[number]>(body, [
        ...fields,
        ...OPTION_FIELDS,
    ]) as Record<string, unknown>
    if (dryRun !== undefined && typeof dryRun !== "boolean") {
        throw new HTTPError(400, "`dryRun` must be true or false.")
    }
    if (!dryRun && (typeof reason !== "string" || !reason.trim())) {
        throw new HTTPError(400, "`reason` is required.")
    }
    if (sources !== undefined && !(Array.isArray(sources) && sources.every(source => typeof source === "string"))) {
        throw new HTTPError(400, "`sources` must be a list of text.")
    }
    return {
        fields: rest as Readonly<Partial<Record<K, unknown>>>,
        options: {
            dryRun: Boolean(dryRun),
            reason: typeof reason === "string" ? reason.trim() : "",
            sources: (sources ?? []) as readonly string[],
        },
    }
}

export type OperationOptions = ReturnType<typeof parseOperation>["options"]

/**
 * Every write goes through here. Writes happen one at a time, even across instances, so an operation can rely on what
 * it has read. A dry run does the database work, then rolls it back, and never calls `apply` or `followUp`.
 *
 * Fetch anything from other sites before calling this, so that a slow response does not hold up other writes.
 */
export const operate = async (
    client: SourceClient,
    { dryRun, reason, sources }: OperationOptions,
    { operation, target, undoable = true }: Readonly<{ operation: string; target: string; undoable?: boolean }>,
    plan: (tracker: ChangeTracker) => Promise<Plan>,
): Promise<OperationResponse> => {
    const id = randomUUID()
    const log = new OperationLog()
    let prepared = false
    let response: OperationResponse
    let followUp: Plan["followUp"]
    try {
        response = await transact(client.provider, async pg => {
            await pg.query("SELECT pg_advisory_xact_lock(hashtext('phylopic-curate'))")
            const tracker = new ChangeTracker(client)
            const planned = await plan(tracker)
            const changes = [...(await tracker.finish()), ...(planned.changes ?? [])]
            const result = planned.result ?? null
            if (dryRun) {
                throw new DryRun({ changes, dryRun, result, warnings: [] })
            }
            await log.prepare({
                changes,
                curator: process.env.CURATE_CURATOR || "unspecified",
                id,
                operation,
                reason,
                result,
                sources,
                target,
                time: new Date().toISOString(),
                undoable: undoable && changes.length > 0,
            })
            prepared = true
            await planned.apply?.()
            followUp = planned.followUp
            return { changes, dryRun, operationID: id, result, warnings: [] }
        })
    } catch (e) {
        if (e instanceof DryRun) {
            return e.response
        }
        if (prepared) {
            await log.resolve({ id, status: "failed" }).catch(console.error)
        }
        throw e
    }
    const warnings: string[] = []
    try {
        warnings.push(...((await followUp?.()) ?? []))
    } catch (e) {
        console.error(e)
        warnings.push("The operation succeeded, but a step after it failed. See the server's output.")
    }
    try {
        await log.resolve({ id, status: "committed", warnings })
    } catch (e) {
        console.error(e)
        warnings.push("The operation succeeded, but its outcome could not be logged.")
    }
    return { ...response, warnings }
}
