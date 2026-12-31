import type { External, Image, Node } from "@phylopic/source-models"
import type { UUID } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import {
    type Change,
    describeRef,
    getFingerprint,
    readRecord,
    type RecordOf,
    type Ref,
    requireRecord,
} from "~/records/records"
import type SourceClient from "~/source/SourceClient"

const isSame = (a: unknown, b: unknown) => getFingerprint(a) === getFingerprint(b)

/** Records what an operation does to each record it touches, and checks that the result can be published. */
export class ChangeTracker {
    private readonly before = new Map<string, Readonly<{ record: unknown; ref: Ref }>>()
    private misgeneralizedBefore: ReadonlySet<UUID> | null = null
    constructor(private readonly client: SourceClient) {}
    /** Call this before changing the record. Returns the record as it was before the operation. */
    async track<R extends Ref>(ref: R): Promise<RecordOf<R> | null> {
        const key = describeRef(ref)
        if (!this.before.has(key)) {
            if (ref.type === "node" || ref.type === "image") {
                this.misgeneralizedBefore ??= new Set(await this.client.images.misgeneralized())
            }
            this.before.set(key, { record: await readRecord(this.client, ref), ref })
        }
        return this.before.get(key)!.record as RecordOf<R> | null
    }
    async trackExisting<R extends Ref>(ref: R): Promise<RecordOf<R>> {
        return (await this.track(ref)) ?? (await requireRecord(this.client, ref))
    }
    async finish(): Promise<readonly Change[]> {
        const changes: Change[] = []
        for (const { record: before, ref } of this.before.values()) {
            const after = await readRecord(this.client, ref)
            if (!isSame(before, after)) {
                changes.push({ after, before, ref })
            }
        }
        for (const change of changes) {
            await this.checkReferences(change)
        }
        await this.checkLineages()
        return changes
    }
    private async checkReferences({ after, before, ref }: Change) {
        if (ref.type === "node" && !after) {
            const { children, externals, images } = this.client.node(ref.uuid)
            const dependents = {
                children: await children.totalItems(),
                externals: Number(await externals.totalItems()),
                images: (await images.specific.totalItems()) + (await images.general.totalItems()),
            }
            if (Object.values(dependents).some(count => count > 0)) {
                throw new HTTPError(
                    409,
                    `The ${describeRef(ref)} is still in use. Merge it, or reassign these first.`,
                    {
                        dependents,
                    },
                )
            }
        }
        if (!after) {
            return
        }
        const fields =
            ref.type === "node"
                ? (["parent"] satisfies (keyof Node)[])
                : ref.type === "image"
                  ? (["specific", "general"] satisfies (keyof Image)[])
                  : ref.type === "external"
                    ? (["node"] satisfies (keyof External)[])
                    : []
        for (const field of fields) {
            const uuid = (after as Record<string, UUID | null>)[field]
            if (uuid && uuid !== (before as Record<string, UUID | null> | null)?.[field]) {
                if (!(await this.client.node(uuid).exists())) {
                    throw new HTTPError(409, `The ${describeRef(ref)} would refer to a deleted node: ${uuid}.`)
                }
            }
        }
    }
    private async checkLineages() {
        if (!this.misgeneralizedBefore) {
            return
        }
        const misgeneralized = (await this.client.images.misgeneralized()).filter(
            uuid => !this.misgeneralizedBefore!.has(uuid),
        )
        if (misgeneralized.length) {
            throw new HTTPError(
                409,
                "The general node of each of these images would no longer be an ancestor of its specific node, which would prevent publishing. Change or clear their general nodes first.",
                { images: misgeneralized },
            )
        }
    }
}
