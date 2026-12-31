import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { parseIdentifier } from "~/taxonomy/nodes"
import { searchExternalTaxa } from "~/taxonomy/searchExternalTaxa"

/** Searches external databases, and finds the nodes that are linked to the results. */
export default createHandler({
    GET: async ({ client, query: { text } }) => {
        if (typeof text !== "string" || text.trim().length < 2) {
            throw new HTTPError(400, "`text` is required.")
        }
        const { matches, unavailable } = await searchExternalTaxa(text.trim())
        const nodes = matches.length
            ? await client.nodes.resolve(matches.map(({ identifier }) => parseIdentifier(identifier)))
            : {}
        return { items: matches.map(match => ({ ...match, node: nodes[match.identifier] ?? null })), unavailable }
    },
})
