import type { Hash } from "@phylopic/utils"
import { parseEmail, trySendEmail } from "~/email/sendEmail"
import { operate, parseOperation } from "~/operations/operate"
import { checkFingerprint, requireRecord } from "~/records/records"
import type SourceClient from "~/source/SourceClient"

export const reject = async (client: SourceClient, hash: Hash, body: unknown) => {
    const { fields, options } = parseOperation(body, ["email", "fingerprint"])
    const email = fields.email ? parseEmail(fields.email) : null
    const ref = { hash, type: "submission" } as const
    return await operate(
        client,
        options,
        { operation: "reject-submission", target: hash, undoable: false },
        async () => {
            const submission = await requireRecord(client, ref)
            checkFingerprint(ref, submission, fields.fingerprint)
            return {
                apply: () => client.submission(hash).delete(),
                changes: [{ after: null, before: submission, ref }],
                followUp: async () => {
                    if (!email) {
                        return ["The contributor was not notified."]
                    }
                    const warning = await trySendEmail(client, submission.contributor, email)
                    return warning ? [warning] : []
                },
                result: { email },
            }
        },
    )
}
