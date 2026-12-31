import { sendFile } from "~/files/sendFile"
import { createHandler } from "~/http/createHandler"
import { getHash } from "~/http/parse"

export default createHandler({
    GET: ({ client, query, res }) => sendFile(res, client.submission(getHash(query)).file),
})
