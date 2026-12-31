import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getPage, getUUID } from "~/http/parse"

/** Images assigned directly to a node, as their `specific` (default) or `general` node. */
export default createHandler({
    GET: ({ client, query }) => {
        const { role = "specific" } = query
        if (role !== "general" && role !== "specific") {
            throw new HTTPError(400, "`role` must be `general` or `specific`.")
        }
        return client.node(getUUID(query)).images[role].page(getPage(query))
    },
})
