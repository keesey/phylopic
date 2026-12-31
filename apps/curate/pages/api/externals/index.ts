import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"

export default createHandler({
    GET: ({ client, query }) => client.externalAuthorities.page(getPage(query)),
})
