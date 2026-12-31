import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { parseIdentifier } from "~/taxonomy/nodes"

/** Finds the nodes linked to external identifiers. Those without a node are omitted. */
export default createHandler({
    GET: async ({ client, query: { identifier } }) => {
        const identifiers = [identifier ?? []].flat()
        if (!identifiers.length) {
            throw new HTTPError(400, "`identifier` is required. It may be repeated.")
        }
        return await client.nodes.resolve(identifiers.map(parseIdentifier))
    },
})
