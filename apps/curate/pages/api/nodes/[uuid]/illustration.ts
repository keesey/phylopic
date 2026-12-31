import type { UUID } from "@phylopic/utils"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"
import { requireRecord } from "~/records/records"
import { collect } from "~/taxonomy/nodes"

/** How a node is illustrated: what is needed to choose a general node for one of its images. */
export default createHandler({
    GET: async ({ client, query }) => {
        const uuid = getUUID(query)
        await requireRecord(client, { type: "node", uuid })
        const { images } = client.node(uuid)
        const cladeImages = await images.clade.totalItems()
        const specificImages = await collect(images.specific)
        const counts = new Map<UUID | null, number>()
        for (const { general } of specificImages) {
            counts.set(general ?? null, (counts.get(general ?? null) ?? 0) + 1)
        }
        const generalNodes = []
        for (const [general, count] of counts) {
            generalNodes.push({
                images: count,
                node: general && (await requireRecord(client, { type: "node", uuid: general })),
            })
        }
        let closestIllustratedAncestor = null
        for (const node of (await collect(client.node(uuid).lineage)).slice(1)) {
            const count = await client.node(node.uuid).images.clade.totalItems()
            if (count > cladeImages) {
                closestIllustratedAncestor = { cladeImages: count, node }
                break
            }
        }
        return {
            cladeImages,
            /** The smallest supertaxon with images that this node's clade does not have. */
            closestIllustratedAncestor,
            /** General nodes of the images with this specific node. `null` is for images without one. */
            generalNodes: generalNodes.sort((a, b) => b.images - a.images),
            specificImages: specificImages.length,
        }
    },
})
