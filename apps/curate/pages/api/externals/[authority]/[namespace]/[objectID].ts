import { isAuthority, isNamespace, isNormalizedText, isObjectID } from "@phylopic/utils"
import type { NextApiRequest } from "next"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID, requireUUID, validate } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, describeRef, requireRecord, respondWithRecord } from "~/records/records"

const getRef = ({ authority, namespace, objectID }: NextApiRequest["query"]) => {
    if (!isAuthority(authority) || !isNamespace(namespace) || !isObjectID(objectID)) {
        throw new HTTPError(404, "Not a valid external identifier.")
    }
    return { authority, namespace, objectID, type: "external" } as const
}

export default createHandler({
    DELETE: async ({ body, client, query }) => {
        const ref = getRef(query)
        const { fields, options } = parseOperation(body, ["fingerprint"])
        return await operate(client, options, { operation: "delete-link", target: describeRef(ref) }, async tracker => {
            checkFingerprint(ref, await tracker.trackExisting(ref), fields.fingerprint)
            await client.external(ref.authority, ref.namespace, ref.objectID).delete()
            return {}
        })
    },
    GET: ({ client, query }) => respondWithRecord(client, getRef(query)),
    /** Creates or reassigns a link. A fingerprint is required only if it exists. */
    PUT: async ({ body, client, query }) => {
        const ref = getRef(query)
        const { fields, options } = parseOperation(body, ["fingerprint", "node", "title"])
        const node = requireUUID(fields.node, "node")
        const title = validate(fields.title, isNormalizedText, "Invalid title.")
        return await operate(client, options, { operation: "set-link", target: describeRef(ref) }, async tracker => {
            const before = await tracker.track(ref)
            if (before) {
                checkFingerprint(ref, before, fields.fingerprint)
            }
            await requireRecord(client, { type: "node", uuid: node })
            const { authority, namespace, objectID } = ref
            await client.external(authority, namespace, objectID).put({ authority, namespace, node, objectID, title })
            return {}
        })
    },
})
