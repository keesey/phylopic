import { iterateList } from "@phylopic/source-client"
import type { Node } from "@phylopic/source-models"
import { getIdentifierParts, isIdentifier, isUUIDv4, type Nomen, normalizeUUID, type UUID } from "@phylopic/utils"
import { randomUUID } from "node:crypto"
import { HTTPError } from "~/http/HTTPError"
import type { ChangeTracker } from "~/operations/ChangeTracker"
import { type ExternalID, requireRecord } from "~/records/records"
import type SourceClient from "~/source/SourceClient"
import type { ExternalLineage } from "./fetchExternalLineage"
import { parseNames } from "./names"

type NodeRecord = Node & { uuid: UUID }

export const collect = async <T>(list: Parameters<typeof iterateList<T, number>>[0]) => {
    const items: T[] = []
    for await (const item of iterateList(list)) {
        items.push(item)
    }
    return items
}

export const parseIdentifier = (value: unknown): ExternalID => {
    if (!isIdentifier(value)) {
        throw new HTTPError(400, "`identifier` must look like `gbif.org/species/1234`.")
    }
    const [authority, namespace, objectID] = getIdentifierParts(value)
    return { authority, namespace, objectID }
}

export const createNode = async (
    client: SourceClient,
    tracker: ChangeTracker,
    names: readonly Nomen[],
    parent: UUID,
): Promise<NodeRecord> => {
    await requireRecord(client, { type: "node", uuid: parent })
    const uuid = normalizeUUID(randomUUID())
    await tracker.track({ type: "node", uuid })
    const now = new Date().toISOString()
    await client.node(uuid).put({ created: now, modified: now, names, parent, uuid })
    return await requireRecord(client, { type: "node", uuid })
}

/** Finds the node for an identifier, creating it (and, for some sources, its ancestors) if needed. */
export const resolveNode = async (
    client: SourceClient,
    tracker: ChangeTracker,
    { authority, namespace, objectID }: ExternalID,
    lineage: ExternalLineage | null,
): Promise<NodeRecord> => {
    if (!lineage) {
        if (!isUUIDv4(objectID)) {
            throw new HTTPError(400, "The identifier of a node must be a UUID.")
        }
        const uuid = normalizeUUID(objectID)
        if (!(await client.node(uuid).exists())) {
            // Merged nodes leave a redirect.
            const redirect = client.external(authority, namespace, uuid)
            if (await redirect.exists()) {
                return await requireRecord(client, { type: "node", uuid: (await redirect.get()).node })
            }
        }
        return await requireRecord(client, { type: "node", uuid })
    }
    const missing: (typeof lineage.taxa)[number][] = []
    let node: NodeRecord | undefined
    for (const taxon of lineage.taxa) {
        const external = client.external(taxon.authority, taxon.namespace, taxon.objectID)
        if (await external.exists()) {
            node = await requireRecord(client, { type: "node", uuid: (await external.get()).node })
            break
        }
        missing.push(taxon)
    }
    if (missing.length && lineage.accepted) {
        const { title, ...accepted } = lineage.accepted
        const identifier = [accepted.authority, accepted.namespace, accepted.objectID].join("/")
        throw new HTTPError(
            409,
            `${authority}/${namespace}/${objectID} is a synonym of ${title} (${identifier}), according to ${authority}. Use that instead, or create the node directly if it should be separate.`,
            { accepted: identifier },
        )
    }
    if (!node) {
        throw new HTTPError(
            409,
            `No ancestor of ${authority}/${namespace}/${objectID} is linked to a node. Link one first, or create the node directly.`,
            { taxa: lineage.taxa },
        )
    }
    for (const taxon of (lineage.createAncestors ? missing : missing.slice(0, 1)).reverse()) {
        const parent: UUID = node.uuid
        node = await createNode(client, tracker, parseNames(taxon.names), parent)
        const { authority, namespace, objectID, title } = taxon
        await tracker.track({ authority, namespace, objectID, type: "external" })
        await client
            .external(authority, namespace, objectID)
            .put({ authority, namespace, node: node.uuid, objectID, title })
    }
    return node
}

/** The general node must be an ancestor of the specific node; otherwise, publishing fails. */
export const checkGeneral = async (client: SourceClient, specific: UUID, general: UUID) => {
    const lineage = await collect(client.node(specific).lineage)
    if (!lineage.slice(1).some(({ uuid }) => uuid === general)) {
        throw new HTTPError(400, "`general` must be an ancestor of the specific node.")
    }
}
