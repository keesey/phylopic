import type { UUID } from "@phylopic/utils"
import { createHandler } from "~/http/createHandler"

/** Every image at once, including unlisted ones. Listing the images themselves takes hundreds of requests. */
export default createHandler({
    GET: async ({ client }) => {
        const pg = await client.provider.getPG()
        const { rows } = await pg.query<{ uuid: UUID }>(
            'SELECT "uuid" FROM image WHERE disabled=0::bit ORDER BY "uuid"',
        )
        return { items: rows.map(({ uuid }) => uuid) }
    },
})
