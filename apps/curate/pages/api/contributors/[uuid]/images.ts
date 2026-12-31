import { createHandler } from "~/http/createHandler"
import { getPage, getUUID } from "~/http/parse"

export default createHandler({
    GET: ({ client, query }) => client.contributor(getUUID(query)).images.page(getPage(query)),
})
