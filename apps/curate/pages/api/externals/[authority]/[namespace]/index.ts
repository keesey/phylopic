import { isAuthority, isNamespace } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"

export default createHandler({
    GET: ({ client, query }) => {
        if (!isAuthority(query.authority) || !isNamespace(query.namespace)) {
            throw new HTTPError(404, "Not a valid namespace.")
        }
        return client.externals(query.authority, query.namespace).page(getPage(query))
    },
})
