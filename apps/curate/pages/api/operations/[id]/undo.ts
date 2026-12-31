import { createHandler } from "~/http/createHandler"
import { parseOperation } from "~/operations/operate"
import { undo } from "~/operations/undo"

export default createHandler({
    POST: ({ body, client, query }) => undo(client, String(query.id), parseOperation(body, []).options),
})
