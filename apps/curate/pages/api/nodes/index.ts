import { createHandler } from "~/http/createHandler"
import { getPage, requireUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { parseNames } from "~/taxonomy/names"
import { createNode } from "~/taxonomy/nodes"

export default createHandler({
    GET: ({ client, query }) => client.nodes.page(getPage(query)),
    POST: async ({ body, client }) => {
        const { fields, options } = parseOperation(body, ["names", "parent"])
        const names = parseNames(fields.names)
        const parent = requireUUID(fields.parent, "parent")
        return await operate(client, options, { operation: "create-node", target: parent }, async tracker => ({
            result: { node: (await createNode(client, tracker, names, parent)).uuid },
        }))
    },
})
