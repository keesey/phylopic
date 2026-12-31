import { SendEmailCommand, SESClient } from "@aws-sdk/client-ses"
import type { UUID } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { parseFields } from "~/http/parse"
import type SourceClient from "~/source/SourceClient"

const FROM = "keesey+phylopic@gmail.com"

export type Email = Readonly<{ body: string; subject: string }>

const escapeHTML = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export const parseEmail = (value: unknown): Email => {
    const { body, subject } = parseFields(value, ["body", "subject"])
    if (typeof body !== "string" || !body.trim() || typeof subject !== "string" || !subject.trim()) {
        throw new HTTPError(400, "An email needs a `subject` and a `body`, both plain text.")
    }
    if (/[\r\n]/.test(subject)) {
        throw new HTTPError(400, "`subject` must be a single line.")
    }
    return { body: body.trim(), subject: subject.trim() }
}

const createHTML = (body: string) =>
    `<body>${body
        .split(/\n{2,}/)
        .map(paragraph => `<p>${escapeHTML(paragraph).replace(/\n/g, "<br />")}</p>`)
        .join("")}</body>`

/** Returns a warning if the email was not sent. Callers never see the address, so it must not appear in the warning. */
export const sendEmail = async (
    client: SourceClient,
    contributor: UUID,
    { body, subject }: Email,
): Promise<string | null> => {
    try {
        const contributorClient = client.contributor(contributor)
        const emailAddress = (await contributorClient.exists()) ? (await contributorClient.get()).emailAddress : null
        if (!emailAddress) {
            return "No email was sent, because the contributor has no email address."
        }
        if (client.mode === "local") {
            console.info(`[EMAIL NOT SENT: LOCAL MODE] ${subject}\n${body}`)
            return "No email was sent, because this is local mode. Its text is in the server's output."
        }
        const { SES_ACCESS_KEY_ID, SES_REGION, SES_SECRET_ACCESS_KEY } = process.env
        if (!SES_ACCESS_KEY_ID || !SES_REGION || !SES_SECRET_ACCESS_KEY) {
            return "No email was sent, because the `SES_*` environment variables are not set."
        }
        const ses = new SESClient({
            credentials: { accessKeyId: SES_ACCESS_KEY_ID, secretAccessKey: SES_SECRET_ACCESS_KEY },
            region: SES_REGION,
        })
        try {
            await ses.send(
                new SendEmailCommand({
                    Destination: { ToAddresses: [emailAddress] },
                    Message: {
                        Body: {
                            Html: { Charset: "UTF-8", Data: createHTML(body) },
                            Text: { Charset: "UTF-8", Data: body },
                        },
                        Subject: { Charset: "UTF-8", Data: subject },
                    },
                    Source: FROM,
                }),
            )
        } finally {
            ses.destroy()
        }
        return null
    } catch (e) {
        console.error(e)
        return "The email could not be sent. See the server's output."
    }
}
