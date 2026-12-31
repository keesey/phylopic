import { createHandler } from "~/http/createHandler"
import { getHash } from "~/http/parse"
import { accept } from "~/submissions/accept"

export default createHandler({
    POST: ({ body, client, query }) => accept(client, getHash(query), body),
})
