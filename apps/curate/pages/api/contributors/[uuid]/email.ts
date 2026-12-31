import { checkEmailSettings, parseEmail, sendEmail } from "~/email/sendEmail"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { getUUID } from "~/http/parse"
import { operate, parseOperation } from "~/operations/operate"
import { requireRecord } from "~/records/records"

/** Writes to a contributor, for example to ask about a pending submission. Fails if the email is not sent. */
export default createHandler({
    POST: async ({ body, client, query }) => {
        const uuid = getUUID(query)
        const { fields, options } = parseOperation(body, ["body", "subject"])
        const email = parseEmail(fields)
        checkEmailSettings(client)
        return await operate(
            client,
            options,
            { operation: "email-contributor", target: uuid, undoable: false },
            async () => {
                const { hasEmailAddress } = await requireRecord(client, { type: "contributor", uuid })
                if (!hasEmailAddress) {
                    throw new HTTPError(409, "The contributor has no email address.")
                }
                let warning: string | null = null
                return {
                    apply: async () => {
                        warning = await sendEmail(client, uuid, email)
                    },
                    followUp: async () => (warning ? [warning] : []),
                    result: { email },
                }
            },
        )
    },
})
