import { type Image, isImage } from "@phylopic/source-models"
import type { UUID } from "@phylopic/utils"
import { createHandler } from "~/http/createHandler"
import { checkLength, getUUID, parseFields, validate } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord, respondWithRecord } from "~/records/records"
import { checkGeneral } from "~/taxonomy/nodes"

const FIELDS = ["attribution", "general", "license", "specific", "sponsor", "unlisted"] as const

export default createHandler({
    DELETE: async ({ body, client, query }) => {
        const ref = { type: "image", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["fingerprint"])
        return await operate(client, options, { operation: "delete-image", target: ref.uuid }, async tracker => {
            checkFingerprint(ref, await tracker.trackExisting(ref), fields.fingerprint)
            await client.image(ref.uuid).delete()
            return {}
        })
    },
    GET: ({ client, query }) => respondWithRecord(client, { type: "image", uuid: getUUID(query) }),
    PATCH: async ({ body, client, query }) => {
        const ref = { type: "image", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["data", "fingerprint"])
        const data = parseFields(fields.data, FIELDS)
        checkLength(data.attribution, "attribution", 192)
        checkLength(data.sponsor, "sponsor", 128)
        return await operate(client, options, { operation: "edit-image", target: ref.uuid }, async tracker => {
            const before = await tracker.trackExisting(ref)
            checkFingerprint(ref, before, fields.fingerprint)
            const changes = {
                ...data,
                // The old general node may not be an ancestor of the new specific node.
                ...("specific" in data && data.specific !== before.specific && !("general" in data)
                    ? { general: null }
                    : null),
            } as Partial<Image>
            const after = validate<Image & { uuid: UUID }>(
                { ...before, ...changes },
                (x, collector): x is Image & { uuid: UUID } => isImage(x, collector),
                "Invalid image.",
            )
            if (after.specific !== before.specific) {
                await requireRecord(client, { type: "node", uuid: after.specific })
            }
            if (after.general && (after.general !== before.general || after.specific !== before.specific)) {
                await checkGeneral(client, after.specific, after.general)
            }
            await client.image(ref.uuid).patch(changes)
            return {}
        })
    },
})
