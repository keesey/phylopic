import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"

/**
 * Restores a deleted node by itself. To reverse a merge, undo the operation instead, which also returns the node's
 * children, images, and links.
 */
export default createHandler({
    POST: async ({ body, client, query }) => {
        const uuid = getUUID(query)
        const { options } = parseOperation(body, [])
        return await operate(client, options, { operation: "restore-node", target: uuid }, async tracker => {
            if (await tracker.track({ type: "node", uuid })) {
                throw new HTTPError(409, "The node is not deleted.")
            }
            const node = client.node(uuid)
            if (!(await node.isRestorable())) {
                throw new HTTPError(404, "No such node, deleted or otherwise.")
            }
            // A merged node leaves a redirect, which would shadow the restored one.
            const redirect = { authority: "phylopic.org", namespace: "nodes", objectID: uuid } as const
            await tracker.track({ ...redirect, type: "external" })
            await client.external(redirect.authority, redirect.namespace, redirect.objectID).delete()
            await node.restore()
            return {}
        })
    },
})
