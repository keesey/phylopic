import { createHash } from "node:crypto"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"

type StoredObject = Readonly<{ body: Buffer; modified: Date; tags: Readonly<Record<string, string>>; type?: string }>

export type LocalS3 = Readonly<{
    clear: () => void
    endpoint: string
    /** Keys are `{bucket}/{key}`. */
    objects: Map<string, StoredObject>
    stop: () => Promise<void>
}>

/** S3 rejects a tag set that exceeds these; failing here keeps that visible in tests. */
const MAX_TAGS = 10
const MAX_TAG_VALUE_LENGTH = 256

const escapeXML = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const unescapeXML = (s: string) =>
    s
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, "&")

const readBody = async (req: IncomingMessage) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) {
        chunks.push(chunk as Buffer)
    }
    return Buffer.concat(chunks)
}

const sendXML = (res: ServerResponse, status: number, xml: string) => {
    res.writeHead(status, { "content-type": "application/xml" })
    res.end(`<?xml version="1.0" encoding="UTF-8"?>${xml}`)
}

const sendError = (res: ServerResponse, status: number, code: string) =>
    sendXML(res, status, `<Error><Code>${code}</Code><Message>${code}</Message></Error>`)

const list = (objects: LocalS3["objects"], bucket: string, params: URLSearchParams, res: ServerResponse) => {
    const prefix = params.get("prefix") ?? ""
    const delimiter = params.get("delimiter")
    const max = Number(params.get("max-keys") ?? 1000)
    const after = params.get("continuation-token") ?? ""
    const entries = new Map<string, string>()
    for (const path of [...objects.keys()].sort()) {
        if (!path.startsWith(`${bucket}/${prefix}`)) {
            continue
        }
        const key = path.slice(bucket.length + 1)
        const end = delimiter ? key.indexOf(delimiter, prefix.length) : -1
        if (end >= 0) {
            const common = key.slice(0, end + 1)
            entries.set(common, `<CommonPrefixes><Prefix>${escapeXML(common)}</Prefix></CommonPrefixes>`)
        } else {
            const { body, modified } = objects.get(path)!
            entries.set(
                key,
                `<Contents><Key>${escapeXML(key)}</Key><LastModified>${modified.toISOString()}</LastModified><Size>${body.length}</Size></Contents>`,
            )
        }
    }
    const remaining = [...entries].filter(([key]) => key > after)
    const page = remaining.slice(0, max)
    const next = remaining.length > page.length ? page[page.length - 1][0] : null
    sendXML(
        res,
        200,
        `<ListBucketResult><IsTruncated>${next !== null}</IsTruncated>${
            next === null ? "" : `<NextContinuationToken>${escapeXML(next)}</NextContinuationToken>`
        }${page.map(([, xml]) => xml).join("")}</ListBucketResult>`,
    )
}

const handle = async (objects: LocalS3["objects"], req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://localhost")
    const path = decodeURIComponent(url.pathname.slice(1)).replace(/\/$/, "")
    const body = await readBody(req)
    const object = objects.get(path)
    if (req.method === "GET" && !path.includes("/")) {
        return list(objects, path, url.searchParams, res)
    }
    if (url.searchParams.has("tagging")) {
        if (!object) {
            return sendError(res, 404, "NoSuchKey")
        }
        if (req.method === "GET") {
            const tags = Object.entries(object.tags).map(
                ([key, value]) => `<Tag><Key>${escapeXML(key)}</Key><Value>${escapeXML(value)}</Value></Tag>`,
            )
            return sendXML(res, 200, `<Tagging><TagSet>${tags.join("")}</TagSet></Tagging>`)
        }
        if (req.method === "PUT") {
            const tags = [
                ...body.toString("utf8").matchAll(/<Tag><Key>([^<]*)<\/Key><Value>([^<]*)<\/Value><\/Tag>/g),
            ].map(([, key, value]) => [unescapeXML(key), unescapeXML(value)] as const)
            if (tags.length > MAX_TAGS || tags.some(([, value]) => value.length > MAX_TAG_VALUE_LENGTH)) {
                return sendError(res, 400, "InvalidTag")
            }
            objects.set(path, { ...object, tags: Object.fromEntries(tags) })
            return res.writeHead(200).end()
        }
    }
    switch (req.method) {
        case "DELETE": {
            objects.delete(path)
            return res.writeHead(204).end()
        }
        case "GET":
        case "HEAD": {
            if (!object) {
                return req.method === "HEAD" ? res.writeHead(404).end() : sendError(res, 404, "NoSuchKey")
            }
            res.writeHead(200, {
                "content-length": object.body.length,
                "content-type": object.type ?? "application/octet-stream",
                "last-modified": object.modified.toUTCString(),
            })
            return res.end(req.method === "HEAD" ? undefined : object.body)
        }
        case "PUT": {
            const copySource = req.headers["x-amz-copy-source"]
            if (typeof copySource === "string") {
                const source = objects.get(decodeURIComponent(copySource).replace(/^\//, ""))
                if (!source) {
                    return sendError(res, 404, "NoSuchKey")
                }
                objects.set(path, { ...source, modified: new Date() })
                return sendXML(res, 200, "<CopyObjectResult></CopyObjectResult>")
            }
            if (req.headers["content-encoding"]?.includes("aws-chunked")) {
                return sendError(res, 501, "NotImplemented")
            }
            objects.set(path, { body, modified: new Date(), tags: {}, type: req.headers["content-type"] })
            return res.writeHead(200, { etag: `"${createHash("md5").update(body).digest("hex")}"` }).end()
        }
        default: {
            return sendError(res, 405, "MethodNotAllowed")
        }
    }
}

/** An in-memory stand-in for the S3 operations `source-client` uses. It has no authentication or persistence. */
export const startLocalS3 = async (port = 0): Promise<LocalS3> => {
    const objects: LocalS3["objects"] = new Map()
    const server = createServer((req, res) => {
        handle(objects, req, res).catch(e => {
            console.error(e)
            sendError(res, 500, "InternalError")
        })
    })
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject)
        server.listen(port, "127.0.0.1", resolve)
    })
    const address = server.address()
    if (!address || typeof address !== "object") {
        throw new Error("No port.")
    }
    return {
        clear: () => objects.clear(),
        endpoint: `http://127.0.0.1:${address.port}`,
        objects,
        stop: () =>
            new Promise(resolve => {
                server.close(() => resolve())
            }),
    }
}
