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

const getSettings = () => {
    const { SES_ACCESS_KEY_ID, SES_REGION, SES_SECRET_ACCESS_KEY } = process.env
    if (!SES_ACCESS_KEY_ID || !SES_REGION || !SES_SECRET_ACCESS_KEY) {
        throw new HTTPError(503, "No email was sent, because the `SES_*` environment variables are not set.")
    }
    return {
        credentials: { accessKeyId: SES_ACCESS_KEY_ID, secretAccessKey: SES_SECRET_ACCESS_KEY },
        region: SES_REGION,
    }
}

/** Throws an error if email cannot be sent. Local mode never sends any, so it needs no settings. */
export const checkEmailSettings = (client: SourceClient) => {
    if (client.mode !== "local") {
        getSettings()
    }
}

/**
 * Throws an error if the email could not be sent. In local mode, returns a warning instead of sending it.
 *
 * Callers never see the address, so it must not appear in any message.
 */
export const sendEmail = async (
    client: SourceClient,
    contributor: UUID,
    { body, subject }: Email,
): Promise<string | null> => {
    const contributorClient = client.contributor(contributor)
    const emailAddress = (await contributorClient.exists()) ? (await contributorClient.get()).emailAddress : null
    if (!emailAddress) {
        throw new HTTPError(409, "No email was sent, because the contributor has no email address.")
    }
    if (client.mode === "local") {
        console.info(`[EMAIL NOT SENT: LOCAL MODE] ${subject}\n${body}`)
        return "No email was sent, because this is local mode. Its text is in the server's output."
    }
    const ses = new SESClient(getSettings())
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
    } catch (e) {
        console.error(e)
        throw new HTTPError(502, "The email could not be sent. See the server's output.")
    } finally {
        ses.destroy()
    }
    return null
}

/** For when the email is secondary, and must not fail what it is about. Returns a warning if it was not sent. */
export const trySendEmail = async (...args: Parameters<typeof sendEmail>): Promise<string | null> => {
    try {
        return await sendEmail(...args)
    } catch (e) {
        if (e instanceof HTTPError) {
            return e.message
        }
        console.error(e)
        return "The email could not be sent. See the server's output."
    }
}
