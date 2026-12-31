import { ValidationError } from "@phylopic/utils"
import { isAWSError } from "@phylopic/utils-aws"
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next"
import SourceClient from "~/source/SourceClient"
import { HTTPError } from "./HTTPError"

export type Context = Readonly<{
    body: unknown
    client: SourceClient
    query: NextApiRequest["query"]
    res: NextApiResponse
}>

type Method = "DELETE" | "GET" | "PATCH" | "POST" | "PUT"

/** Returns the response body, or `undefined` if the response has already been sent. */
type MethodHandler = (context: Context) => Promise<unknown>

const sendError = (res: NextApiResponse, e: unknown) => {
    if (e instanceof HTTPError) {
        return res.status(e.status).json({ message: e.message, ...e.details })
    }
    if (e instanceof ValidationError) {
        return res.status(400).json({ faults: e.faults, message: e.message })
    }
    console.error(e)
    if (isAWSError(e) && e.$metadata.httpStatusCode === 404) {
        return res.status(404).json({ message: "File not found." })
    }
    res.status(500).json({ message: "An unexpected error occurred. See the server's output." })
}

export const createHandler =
    (methods: Readonly<Partial<Record<Method, MethodHandler>>>): NextApiHandler =>
    async (req, res) => {
        let client: SourceClient | undefined
        try {
            const handler = Object.hasOwn(methods, req.method ?? "") ? methods[req.method as Method] : undefined
            if (!handler) {
                res.setHeader("allow", Object.keys(methods).join(", "))
                throw new HTTPError(405, "Method not allowed.")
            }
            client = new SourceClient()
            const result = await handler({ body: req.body, client, query: req.query, res })
            if (result !== undefined) {
                res.status(200).json(result)
            }
        } catch (e) {
            sendError(res, e)
        } finally {
            await client?.destroy()
        }
    }
