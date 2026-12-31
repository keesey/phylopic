import type { PageConfig } from "next"
import { checkImageFile } from "~/files/checkImageFile"
import { sendFile } from "~/files/sendFile"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord } from "~/records/records"

export const config: PageConfig = { api: { bodyParser: { sizeLimit: "48mb" }, responseLimit: false } }

/** Replacing a file keeps the previous one in storage, but restoring it is manual. */
export default createHandler({
    GET: ({ client, query, res }) => sendFile(res, client.image(getUUID(query)).file),
    PUT: async ({ body, client, query }) => {
        const ref = { type: "image", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["data", "fingerprint", "type"])
        const file = checkImageFile(fields.data, fields.type)
        return await operate(
            client,
            options,
            { operation: "replace-image-file", target: ref.uuid, undoable: false },
            async () => {
                checkFingerprint(ref, await requireRecord(client, ref), fields.fingerprint)
                return {
                    apply: () => client.image(ref.uuid).file.put(file),
                    result: { bytes: file.data.length, type: file.type },
                }
            },
        )
    },
})
