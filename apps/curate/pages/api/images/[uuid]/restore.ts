import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"

export default createHandler({
    POST: async ({ body, client, query }) => {
        const uuid = getUUID(query)
        const { options } = parseOperation(body, [])
        return await operate(client, options, { operation: "restore-image", target: uuid }, async tracker => {
            if (await tracker.track({ type: "image", uuid })) {
                throw new HTTPError(409, "The image is not deleted.")
            }
            const image = client.image(uuid)
            if (!(await image.isRestorable())) {
                throw new HTTPError(404, "No such image, deleted or otherwise.")
            }
            await image.restore()
            return {}
        })
    },
})
