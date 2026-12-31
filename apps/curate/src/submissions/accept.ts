import { isImage } from "@phylopic/source-models"
import { type Hash, normalizeUUID, stringifyNomen, type UUID } from "@phylopic/utils"
import { randomUUID } from "node:crypto"
import { HTTPError } from "~/http/HTTPError"
import { requireUUID, validate } from "~/http/parse"
import { OperationLog } from "~/operations/OperationLog"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord } from "~/records/records"
import type SourceClient from "~/source/SourceClient"
import { fetchExternalLineage } from "~/taxonomy/fetchExternalLineage"
import { hasName, parseNames } from "~/taxonomy/names"
import { checkGeneral, collect, createNode, parseIdentifier, resolveNode } from "~/taxonomy/nodes"

const OPERATION = "accept-submission"

/** If deletion failed after an earlier acceptance, the submission is still listed, but must not be accepted twice. */
const checkNotAccepted = async (client: SourceClient, hash: Hash) => {
    for (const { operation, result, status, target } of await new OperationLog().list()) {
        if (operation === OPERATION && status === "committed" && target === hash) {
            const { image } = result as { image: UUID }
            if (await client.image(image).exists()) {
                throw new HTTPError(409, "This submission was already accepted. Reject it to clear it.", { image })
            }
        }
    }
}

export const accept = async (client: SourceClient, hash: Hash, body: unknown) => {
    const { fields, options } = parseOperation(body, ["fingerprint", "general", "unlisted"])
    const { unlisted = false } = fields
    if (typeof unlisted !== "boolean") {
        throw new HTTPError(400, "`unlisted` must be true or false.")
    }
    const ref = { hash, type: "submission" } as const
    const requireSubmitted = async () => {
        const submission = await requireRecord(client, ref)
        checkFingerprint(ref, submission, fields.fingerprint)
        if (submission.status !== "submitted") {
            throw new HTTPError(409, "The contributor has not finished this submission.")
        }
        return submission
    }
    const identifier = parseIdentifier((await requireSubmitted()).identifier)
    const lineage = await fetchExternalLineage(identifier)
    return await operate(client, options, { operation: OPERATION, target: hash, undoable: false }, async tracker => {
        const submission = await requireSubmitted()
        await checkNotAccepted(client, hash)
        let node = await resolveNode(client, tracker, identifier, lineage)
        if (submission.newTaxonName) {
            const names = parseNames([submission.newTaxonName])
            const existing = (await collect(client.node(node.uuid).children)).find(child =>
                hasName(child.names, names[0]),
            )
            if (existing) {
                throw new HTTPError(
                    409,
                    `"${stringifyNomen(names[0])}" already exists. Set the submission's identifier to that node, and clear \`newTaxonName\`.`,
                    { node: existing },
                )
            }
            node = await createNode(client, tracker, names, node.uuid)
        }
        const general = fields.general ? requireUUID(fields.general, "general") : null
        if (general) {
            await checkGeneral(client, node.uuid, general)
        }
        const uuid = normalizeUUID(randomUUID())
        await tracker.track({ type: "image", uuid })
        const image = {
            attribution: submission.attribution,
            contributor: submission.contributor,
            created: submission.created,
            general,
            license: submission.license,
            modified: submission.created,
            specific: node.uuid,
            sponsor: submission.sponsor,
            unlisted,
            uuid,
        }
        validate(image, isImage, "The submission is not valid.")
        await requireRecord(client, { type: "contributor", uuid: submission.contributor })
        await client.image(uuid).put(image)
        return {
            apply: () => client.copySubmissionToSourceImage(hash, uuid),
            followUp: async () => {
                try {
                    await client.submission(hash).delete()
                    return []
                } catch (e) {
                    console.error(e)
                    return ["The image was accepted, but the submission could not be removed. Reject it to clear it."]
                }
            },
            result: { image: uuid, node: node.uuid },
        }
    })
}
