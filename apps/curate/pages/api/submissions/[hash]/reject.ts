import { createHandler } from "~/http/createHandler"
import { getHash } from "~/http/parse"
import { reject } from "~/submissions/reject"

export default createHandler({
    POST: ({ body, client, query }) => reject(client, getHash(query), body),
})
