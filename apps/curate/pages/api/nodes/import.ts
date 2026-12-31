import { createHandler } from "~/http/createHandler"
import { operate, parseOperation } from "~/operations/operate"
import { fetchExternalLineage } from "~/taxonomy/fetchExternalLineage"
import { parseIdentifier, resolveNode } from "~/taxonomy/nodes"

/** Finds the node for an external taxon, or creates it. */
export default createHandler({
    POST: async ({ body, client }) => {
        const { fields, options } = parseOperation(body, ["identifier"])
        const identifier = parseIdentifier(fields.identifier)
        const lineage = await fetchExternalLineage(identifier)
        return await operate(
            client,
            options,
            { operation: "import-node", target: String(fields.identifier) },
            async tracker => ({ result: { node: (await resolveNode(client, tracker, identifier, lineage)).uuid } }),
        )
    },
})
