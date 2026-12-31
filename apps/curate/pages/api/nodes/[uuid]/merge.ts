import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID, requireUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint } from "~/records/records"
import { collect } from "~/taxonomy/nodes"

/** Merges the `suppressed` node into this one, which keeps its canonical name. */
export default createHandler({
    POST: async ({ body, client, query }) => {
        const conserved = { type: "node", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["fingerprint", "suppressed", "suppressedFingerprint"])
        const suppressed = { type: "node", uuid: requireUUID(fields.suppressed, "suppressed") } as const
        if (conserved.uuid === suppressed.uuid) {
            throw new HTTPError(400, "A node cannot be merged into itself.")
        }
        return await operate(client, options, { operation: "merge-nodes", target: conserved.uuid }, async tracker => {
            checkFingerprint(conserved, await tracker.trackExisting(conserved), fields.fingerprint)
            checkFingerprint(
                suppressed,
                await tracker.trackExisting(suppressed),
                fields.suppressedFingerprint,
                "suppressedFingerprint",
            )
            const { children, externals, images } = client.node(suppressed.uuid)
            for (const { uuid } of await collect(children)) {
                await tracker.track({ type: "node", uuid })
            }
            for (const { uuid } of [...(await collect(images.specific)), ...(await collect(images.general))]) {
                await tracker.track({ type: "image", uuid })
            }
            for (const { authority, namespace, objectID } of await collect(externals)) {
                await tracker.track({ authority, namespace, objectID, type: "external" })
            }
            await tracker.track({
                authority: "phylopic.org",
                namespace: "nodes",
                objectID: suppressed.uuid,
                type: "external",
            })
            await client.node(conserved.uuid).absorb(suppressed.uuid)
            return { result: { conserved: conserved.uuid, suppressed: suppressed.uuid } }
        })
    },
})
