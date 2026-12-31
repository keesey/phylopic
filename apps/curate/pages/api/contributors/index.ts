import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"
import { redactContributor } from "~/records/records"

export default createHandler({
    GET: async ({ client, query }) => {
        const { items, next } = await client.contributors.page(getPage(query))
        return { items: items.map(redactContributor), next }
    },
})
