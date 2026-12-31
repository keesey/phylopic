import { isNormalizedText } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { checkLength, getUUID, parseFields, validate } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, respondWithRecord } from "~/records/records"

/** Email addresses can be neither read nor changed. */
export default createHandler({
    GET: ({ client, query }) => respondWithRecord(client, { type: "contributor", uuid: getUUID(query) }),
    PATCH: async ({ body, client, query }) => {
        const ref = { type: "contributor", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["data", "fingerprint"])
        const data = parseFields(fields.data, ["name", "showEmailAddress"])
        if ("name" in data) {
            validate(data.name, isNormalizedText, "Invalid name.")
            checkLength(data.name, "name", 128)
        }
        if ("showEmailAddress" in data && typeof data.showEmailAddress !== "boolean") {
            throw new HTTPError(400, "`showEmailAddress` must be true or false.")
        }
        return await operate(client, options, { operation: "edit-contributor", target: ref.uuid }, async tracker => {
            checkFingerprint(ref, await tracker.trackExisting(ref), fields.fingerprint)
            await client.contributor(ref.uuid).patch(data as { name?: string; showEmailAddress?: boolean })
            return {}
        })
    },
})
