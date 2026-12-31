import { isAuthority } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"

export default createHandler({
    GET: ({ client, query }) => {
        if (!isAuthority(query.authority)) {
            throw new HTTPError(404, "Not a valid authority.")
        }
        return client.externalNamespaces(query.authority).page(getPage(query))
    },
})
