import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { OperationLog } from "~/operations/OperationLog"

export default createHandler({
    GET: async ({ query }) => {
        const operation = await new OperationLog().get(String(query.id))
        if (!operation) {
            throw new HTTPError(404, "No such operation.")
        }
        return operation
    },
})
