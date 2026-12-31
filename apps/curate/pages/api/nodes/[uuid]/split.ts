import { normalizeUUID } from "@phylopic/utils"
import { randomUUID } from "node:crypto"
import { createHandler } from "~/http/createHandler"
import { getUUID, requireArray, requireUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint } from "~/records/records"
import { parseNames } from "~/taxonomy/names"
import { parseIdentifier } from "~/taxonomy/nodes"

/**
 * Moves names, and optionally children, external links, and images, into a new node with the same parent. Images are
 * those with this as their specific node.
 */
export default createHandler({
    POST: async ({ body, client, query }) => {
        const ref = { type: "node", uuid: getUUID(query) } as const
        const { fields, options } = parseOperation(body, ["children", "externals", "fingerprint", "images", "names"])
        const names = parseNames(fields.names)
        const children = requireArray(fields.children, "children").map(uuid => requireUUID(uuid, "children"))
        const externals = requireArray(fields.externals, "externals").map(parseIdentifier)
        const images = requireArray(fields.images, "images").map(uuid => requireUUID(uuid, "images"))
        return await operate(client, options, { operation: "split-node", target: ref.uuid }, async tracker => {
            checkFingerprint(ref, await tracker.trackExisting(ref), fields.fingerprint)
            const uuid = normalizeUUID(randomUUID())
            await tracker.track({ type: "node", uuid })
            for (const child of children) {
                await tracker.trackExisting({ type: "node", uuid: child })
            }
            for (const external of externals) {
                await tracker.trackExisting({ ...external, type: "external" })
            }
            for (const image of images) {
                await tracker.trackExisting({ type: "image", uuid: image })
            }
            await client.node(ref.uuid).split(uuid, names, externals, { children, images })
            return { result: { node: uuid } }
        })
    },
})
