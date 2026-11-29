import { handleAPIError } from "@phylopic/source-client"
import { type JWT, verifyJWT } from "@phylopic/source-models"
import { type EmailAddress, isEmailAddress, isUUIDv4, type UUID, ValidationFaultCollector } from "@phylopic/utils"
import type { NextApiHandler } from "next"
import { ensureContributorForEmail } from "~/auth/contributor/resolveContributorForEmail"
import issueJWT from "~/auth/jwt/issueJWT"
import SourceClient from "~/source/SourceClient"

const index: NextApiHandler<JWT> = async (req, res) => {
    let client: SourceClient | undefined
    const now = new Date()
    try {
        if (req.method === "OPTIONS") {
            res.setHeader("allow", "OPTIONS, POST")
            res.status(204)
        } else if (req.method !== "POST") {
            res.setHeader("allow", "OPTIONS, POST")
            throw 405
        } else {
            const email = req.query.email as EmailAddress
            const jti = req.query.jti as UUID
            const faultCollector = new ValidationFaultCollector()
            if (!isEmailAddress(email, faultCollector.sub("email")) || !isUUIDv4(jti, faultCollector.sub("jti"))) {
                console.warn(faultCollector.list())
                throw 404
            }
            const secret = process.env.AUTH_SECRET_KEY
            if (!secret) {
                throw 500
            }
            client = new SourceClient()
            const authTokenClient = client.authToken(email)
            if (!(await authTokenClient.exists())) {
                throw 404
            }
            const token = await authTokenClient.get()
            const payload = verifyJWT(token, secret)
            if (payload?.jti !== jti || !isUUIDv4(payload.sub)) {
                throw 404
            }
            if (typeof payload.exp !== "number" || payload.exp * 1000 <= now.valueOf()) {
                throw 410
            }
            const expires = new Date(payload.exp * 1000)
            const contributorUuid = await ensureContributorForEmail(client, payload.sub, email)
            let sessionToken = token
            if (contributorUuid !== payload.sub) {
                const remainingMs = payload.exp * 1000 - now.valueOf()
                sessionToken = await issueJWT(contributorUuid, remainingMs, now)
            }
            await authTokenClient.delete()
            res.setHeader("expires", expires.toString())
            res.setHeader("content-type", "application/jwt")
            res.status(200)
            res.send(sessionToken)
        }
    } catch (e) {
        handleAPIError(res, e)
    } finally {
        await client?.destroy()
    }
    res.end()
}

export default index
