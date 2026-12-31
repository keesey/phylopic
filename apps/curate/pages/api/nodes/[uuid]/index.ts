import type { Node } from "@phylopic/source-models"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID, parseFields, requireUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord, respondWithRecord } from "~/records/records"
import { parseNames } from "~/taxonomy/names"

export default createHandler({
    DELETE: async ({ body, client, query }) => {
        const ref = { type: "node", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["fingerprint"])
        return await operate(client, options, { operation: "delete-node", target: ref.uuid }, async tracker => {
            checkFingerprint(ref, await tracker.trackExisting(ref), fields.fingerprint)
            await client.node(ref.uuid).delete()
            return {}
        })
    },
    GET: ({ client, query }) => respondWithRecord(client, { type: "node", uuid: getUUID(query) }),
    PATCH: async ({ body, client, query }) => {
        const ref = { type: "node", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["data", "fingerprint"])
        const data = parseFields(fields.data, ["names", "parent"])
        const changes: { -readonly [K in "names" | "parent"]?: Node[K] } = {}
        if ("names" in data) {
            changes.names = parseNames(data.names)
        }
        if ("parent" in data) {
            changes.parent = requireUUID(data.parent, "parent")
        }
        return await operate(client, options, { operation: "edit-node", target: ref.uuid }, async tracker => {
            const before = await tracker.trackExisting(ref)
            checkFingerprint(ref, before, fields.fingerprint)
            if (changes.parent) {
                if (!before.parent) {
                    throw new HTTPError(409, "The root node cannot have a parent.")
                }
                await requireRecord(client, { type: "node", uuid: changes.parent })
            }
            await client.node(ref.uuid).patch(changes)
            return {}
        })
    },
})
