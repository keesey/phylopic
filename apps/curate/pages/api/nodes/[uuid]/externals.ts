import { createHandler } from "~/http/createHandler"
import { getPage, getUUID } from "~/http/parse"

export default createHandler({
    GET: ({ client, query }) => client.node(getUUID(query)).externals.page(getPage(query)),
})
