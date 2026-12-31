import { isSubmission, type Submission } from "@phylopic/source-models"
import { createHandler } from "~/http/createHandler"
import { checkLength, getHash, parseFields, validate } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord, respondWithRecord } from "~/records/records"

const FIELDS = ["attribution", "identifier", "license", "newTaxonName", "sponsor", "status"] as const

export default createHandler({
    GET: ({ client, query }) => respondWithRecord(client, { hash: getHash(query), type: "submission" }),
    PATCH: async ({ body, client, query }) => {
        const hash = getHash(query)
        const { fields, options } = parseOperation(body, ["data", "fingerprint"])
        const data = parseFields(fields.data, FIELDS)
        checkLength(data.attribution, "attribution", 192)
        checkLength(data.sponsor, "sponsor", 128)
        const ref = { hash, type: "submission" } as const
        return await operate(client, options, { operation: "edit-submission", target: hash }, async tracker => {
            const before = await tracker.trackExisting(ref)
            checkFingerprint(ref, before, fields.fingerprint)
            const after = validate<Submission>({ ...before, ...data }, isSubmission, "Invalid submission.")
            return {
                apply: () => client.submission(hash).put(after),
                changes: [{ after, before, ref }],
            }
        })
    },
})
