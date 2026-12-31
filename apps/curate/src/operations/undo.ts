import type { Submission } from "@phylopic/source-models"
import { ValidationError } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { type Change, describeRef, getFingerprint } from "~/records/records"
import type SourceClient from "~/source/SourceClient"
import { type OperationOptions, operate } from "./operate"
import { OperationLog } from "./OperationLog"

/** Writes a record as it was. The database row always still exists, since deletion only disables it. */
const revert = async (client: SourceClient, { after, before, ref }: Change) => {
    if (ref.type === "submission") {
        return
    }
    const modified = new Date().toISOString()
    if (ref.type === "contributor") {
        const { name, showEmailAddress } = before as { name: string; showEmailAddress: boolean }
        return await client.contributor(ref.uuid).patch({ modified, name, showEmailAddress })
    }
    const editor =
        ref.type === "external"
            ? client.external(ref.authority, ref.namespace, ref.objectID)
            : ref.type === "node"
              ? client.node(ref.uuid)
              : client.image(ref.uuid)
    if (!before) {
        await editor.delete()
    } else {
        await editor.put((ref.type === "external" ? before : { ...before, modified }) as never)
    }
}

/** Restores each record that has not changed since the operation, and reports the others. */
export const undo = async (client: SourceClient, id: string, options: OperationOptions) => {
    const original = await new OperationLog().get(id)
    if (!original) {
        throw new HTTPError(404, "No such operation.")
    }
    if (original.status !== "committed" || !original.undoable) {
        throw new HTTPError(409, "This operation cannot be undone automatically.", { operation: original })
    }
    return await operate(client, options, { operation: "undo", target: original.target }, async tracker => {
        const skipped: string[] = []
        let pending: Change[] = []
        for (const change of original.changes) {
            if (getFingerprint(await tracker.track(change.ref)) === getFingerprint(change.after)) {
                pending.push(change)
            } else {
                skipped.push(describeRef(change.ref))
            }
        }
        if (!pending.length) {
            throw new HTTPError(409, "Every record has changed since this operation.", { skipped })
        }
        const submissions = pending.filter(({ ref }) => ref.type === "submission")
        // A move may be cyclic until another is reverted, so keep going for as long as any succeed.
        while (pending.length) {
            const refused: Change[] = []
            let error: unknown
            for (const change of pending) {
                try {
                    await revert(client, change)
                } catch (e) {
                    if (!(e instanceof ValidationError)) {
                        throw e
                    }
                    error = e
                    refused.push(change)
                }
            }
            if (refused.length === pending.length) {
                throw error
            }
            pending = refused
        }
        return {
            apply: async () => {
                for (const { before, ref } of submissions) {
                    if (ref.type === "submission") {
                        await client.submission(ref.hash).put(before as Submission)
                    }
                }
            },
            changes: submissions.map(({ after, before, ref }) => ({ after: before, before: after, ref })),
            result: { skipped, undid: id },
        }
    })
}
