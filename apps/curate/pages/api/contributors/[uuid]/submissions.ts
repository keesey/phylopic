import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"

/** `page` is the `next` value of the previous page. */
export default createHandler({
    GET: async ({ client, query }) => {
        if (Array.isArray(query.page)) {
            throw new HTTPError(400, "Repeated parameter.")
        }
        const { items, next } = await client.contributor(getUUID(query)).submissions.page(query.page)
        return { items: items.map(({ Key, ...item }) => ({ ...item, hash: Key.replace(/^files\//, "") })), next }
    },
})
