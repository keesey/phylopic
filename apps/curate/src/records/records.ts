import type { Contributor, External, Image, Node, Submission } from "@phylopic/source-models"
import type { Authority, Hash, Namespace, ObjectID, UUID } from "@phylopic/utils"
import { stringifyNormalized } from "@phylopic/utils"
import { createHash } from "node:crypto"
import { HTTPError } from "~/http/HTTPError"
import type SourceClient from "~/source/SourceClient"

export type ExternalID = Readonly<{ authority: Authority; namespace: Namespace; objectID: ObjectID }>

/** Email addresses never leave the API, nor enter the log. */
export type PublicContributor = Omit<Contributor, "emailAddress"> & Readonly<{ hasEmailAddress: boolean; uuid: UUID }>

type Records = {
    contributor: PublicContributor
    external: External & ExternalID
    image: Image & { uuid: UUID }
    node: Node & { uuid: UUID }
    submission: Submission
}

export type Ref =
    | Readonly<{ type: "contributor" | "image" | "node"; uuid: UUID }>
    | Readonly<{ hash: Hash; type: "submission" }>
    | (Readonly<{ type: "external" }> & ExternalID)

export type RecordOf<R extends Ref> = Records[R["type"]]

export type Change = Readonly<{ after: unknown; before: unknown; ref: Ref }>

export const redactContributor = ({
    emailAddress,
    ...contributor
}: Contributor & { uuid: UUID }): PublicContributor => ({
    ...contributor,
    hasEmailAddress: Boolean(emailAddress),
})

export const describeRef = (ref: Ref) => {
    switch (ref.type) {
        case "external":
            return `external ${[ref.authority, ref.namespace, ref.objectID].map(encodeURIComponent).join("/")}`
        case "submission":
            return `submission ${ref.hash}`
        default:
            return `${ref.type} ${ref.uuid}`
    }
}

const getReader = (client: SourceClient, ref: Ref) => {
    switch (ref.type) {
        case "contributor":
            return client.contributor(ref.uuid)
        case "external":
            return client.external(ref.authority, ref.namespace, ref.objectID)
        case "image":
            return client.image(ref.uuid)
        case "node":
            return client.node(ref.uuid)
        case "submission":
            return client.submission(ref.hash)
    }
}

export const readRecord = async <R extends Ref>(client: SourceClient, ref: R): Promise<RecordOf<R> | null> => {
    const reader = getReader(client, ref)
    if (!(await reader.exists())) {
        return null
    }
    const record = await reader.get()
    return (
        ref.type === "contributor" ? redactContributor(record as Contributor & { uuid: UUID }) : record
    ) as RecordOf<R>
}

export const requireRecord = async <R extends Ref>(client: SourceClient, ref: R): Promise<RecordOf<R>> => {
    const record = await readRecord(client, ref)
    if (!record) {
        throw new HTTPError(404, `Not found: ${describeRef(ref)}.`)
    }
    return record
}

export const getFingerprint = (record: unknown) =>
    createHash("sha256").update(stringifyNormalized(record)).digest("hex").slice(0, 32)

/** Refuses a write by a caller who has not seen the record as it is now. */
export const checkFingerprint = (ref: Ref, record: unknown, fingerprint: unknown, field = "fingerprint") => {
    if (typeof fingerprint !== "string" || !fingerprint) {
        throw new HTTPError(428, `\`${field}\` is required. Read the ${describeRef(ref)} first.`)
    }
    if (fingerprint !== getFingerprint(record)) {
        throw new HTTPError(409, `The ${describeRef(ref)} has changed since it was read.`, {
            current: { data: record, fingerprint: getFingerprint(record) },
        })
    }
}

export const respondWithRecord = async (client: SourceClient, ref: Ref) => {
    const data = await requireRecord(client, ref)
    return { data, fingerprint: getFingerprint(data) }
}
