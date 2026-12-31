import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"

export default createHandler({
    GET: async ({ client, query }) => {
        if (typeof query.text !== "string" || !query.text.trim()) {
            throw new HTTPError(400, "`text` is required.")
        }
        return await client.nodes.search(query.text).page(getPage(query))
    },
})
