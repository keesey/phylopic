import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getPage, getUUID } from "~/http/parse"

/** Images with a node as their `specific` (default) or `general` node, or with a specific node in its `clade`. */
export default createHandler({
    GET: ({ client, query }) => {
        const { role = "specific" } = query
        if (role !== "clade" && role !== "general" && role !== "specific") {
            throw new HTTPError(400, "`role` must be `clade`, `general`, or `specific`.")
        }
        return client.node(getUUID(query)).images[role].page(getPage(query))
    },
})
