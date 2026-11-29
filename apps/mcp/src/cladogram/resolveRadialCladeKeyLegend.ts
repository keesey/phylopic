import type { PhyloPicClient } from "../client/PhyloPicClient.js"
import { pickImage } from "./pickImage.js"
import { resolveLabelForCladogramNode } from "./resolveLabelViaDescendantPhylogeny.js"
import type { CladogramTreeNode, LicenseFilters } from "./types.js"
import type { RadialNodeArt } from "@phylopic/diagrams"

const findNodeById = (root: CladogramTreeNode, nodeId: string): CladogramTreeNode | undefined => {
    if (root.id === nodeId) return root
    for (const c of root.children) {
        const hit = findNodeById(c, nodeId)
        if (hit) return hit
    }
    return undefined
}

const collectContextLabels = (root: CladogramTreeNode): string[] => {
    const out: string[] = []
    const walk = (n: CladogramTreeNode) => {
        if (n.label) out.push(n.label)
        n.children.forEach(walk)
    }
    walk(root)
    return out
}

const labeledAncestorsRootToParent = (
    root: CladogramTreeNode,
    nodeId: string,
): readonly string[] => {
    const chain: string[] = []
    const walk = (n: CladogramTreeNode, ancestors: string[]): boolean => {
        if (n.id === nodeId) {
            chain.push(...ancestors)
            return true
        }
        const next = n.label ? [...ancestors, n.label] : ancestors
        for (const c of n.children) {
            if (walk(c, next)) return true
        }
        return false
    }
    walk(root, [])
    return chain
}

/** Resolve PhyloPic UUIDs for selected legend clades only (clade-key radial mode). */
export const resolveRadialLegendCladeUuids = async (
    client: PhyloPicClient,
    root: CladogramTreeNode,
    legendCladeIds: readonly string[],
    onWarning: (message: string) => void = () => {},
): Promise<Record<string, string>> => {
    const contextLabels = collectContextLabels(root)
    const nodeUuids: Record<string, string> = {}

    for (const nodeId of legendCladeIds) {
        const node = findNodeById(root, nodeId)
        if (!node?.label) continue
        try {
            const resolved = await resolveLabelForCladogramNode(client, node.label, [], {
                contextLabels,
                labeledAncestorLabels: labeledAncestorsRootToParent(root, nodeId),
            })
            nodeUuids[nodeId] = resolved.nodeUuid
            for (const w of resolved.warnings) onWarning(w)
        } catch (e) {
            onWarning(
                `Resolve legend clade ${node.label}: ${e instanceof Error ? e.message : e}`,
            )
        }
    }

    return nodeUuids
}

export const pickRadialLegendCladeSilhouettes = async (
    client: PhyloPicClient,
    legendNodeIds: readonly string[],
    nodeUuids: Readonly<Record<string, string>>,
    filters: LicenseFilters,
): Promise<Record<string, RadialNodeArt | null>> => {
    const nodeArtById: Record<string, RadialNodeArt | null> = {}

    for (const nodeId of legendNodeIds) {
        const phylopicUuid = nodeUuids[nodeId]
        if (!phylopicUuid) continue
        try {
            const pick = await pickImage(client, phylopicUuid, filters)
            if (pick.image) {
                nodeArtById[nodeId] = {
                    vectorUrl: pick.image.vectorUrl,
                    imageUuid: pick.image.uuid,
                    nodeUuid: phylopicUuid,
                }
            } else {
                nodeArtById[nodeId] = { nodeUuid: phylopicUuid }
            }
        } catch {
            nodeArtById[nodeId] = { nodeUuid: phylopicUuid }
        }
    }

    return nodeArtById
}
