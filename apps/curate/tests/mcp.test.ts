import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { readdirSync } from "node:fs"
import { createServer as createHTTPServer, type Server } from "node:http"
import { mkdir, writeFile } from "node:fs/promises"
import type { AddressInfo } from "node:net"
import { fileURLToPath } from "node:url"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { createServer } from "../mcp/createServer.mts"
import { CurationAPI } from "../mcp/CurationAPI.mts"
import { ANIMALIA, call, CC0, CHORDATA, CONTRIBUTOR, HASH, IMAGE, METAZOA, ROOT, UPLOAD, useAPI } from "./setup"

const OTHER_IMAGE = "77777777-7777-4777-8777-777777777777"
const PAGES = fileURLToPath(new URL("../pages/api", import.meta.url))
const svg = (shape: string, attributes = "") =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" ${attributes}>${shape}</svg>`)

/** Finds the route file for a path as Next.js would, preferring fixed segments to parameters. */
const routes = (readdirSync as (path: string, options: object) => string[])(PAGES, { recursive: true })
    .filter(file => file.endsWith(".ts"))
    .map(file => file.replace(/\.ts$/, ""))
    .sort((a, b) => a.split("[").length - b.split("[").length)
    .map(file => ({
        file,
        pattern: new RegExp(`^/api/${file.replace(/\/?index$/, "").replace(/\[(\w+)\]/g, "(?<$1>[^/]+)")}$`),
    }))

describe("MCP server", () => {
    const api = useAPI()
    const methods = new Set<string>()
    let http: Server
    let client: Client

    beforeAll(async () => {
        http = createHTTPServer(async (req, res) => {
            methods.add(req.method ?? "")
            const url = new URL(req.url ?? "", "http://localhost")
            const route = routes.find(({ pattern }) => pattern.test(url.pathname))
            if (req.headers.authorization !== "Bearer test" || !route) {
                res.writeHead(route ? 401 : 404).end("{}")
                return
            }
            const query: Record<string, string | string[]> = {}
            for (const key of new Set(url.searchParams.keys())) {
                const values = url.searchParams.getAll(key)
                query[key] = values.length > 1 ? values : values[0]
            }
            for (const [key, value] of Object.entries(route.pattern.exec(url.pathname)?.groups ?? {})) {
                query[key] = decodeURIComponent(value)
            }
            const { body, headers, status } = await call(route.file, { query })
            res.writeHead(status, headers as Record<string, string>)
            res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body))
        })
        await new Promise<void>(resolve => http.listen(0, "127.0.0.1", resolve))
        client = await connect("test")
    })

    const connect = async (token: string) => {
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
        const { port } = http.address() as AddressInfo
        await createServer(new CurationAPI(`http://127.0.0.1:${port}`, token)).connect(serverTransport)
        const connected = new Client({ name: "test", version: "0" })
        await connected.connect(clientTransport)
        return connected
    }

    afterAll(async () => {
        await client?.close()
        await new Promise(resolve => http.close(resolve))
    })

    const use = async (name: string, args: Record<string, unknown> = {}) => {
        const { content, isError } = (await client.callTool({ arguments: args, name })) as {
            content: { data?: string; text?: string }[]
            isError?: boolean
        }
        const message = content[0].text ?? ""
        return {
            data: isError ? undefined : JSON.parse(message),
            error: isError ? message : undefined,
            png: content[1]?.data ? Buffer.from(content[1].data, "base64") : undefined,
        }
    }

    const setImageFile = (uuid: string, body: Buffer, type = "image/svg+xml") =>
        api.s3.objects.set(`source-images.phylopic.org/images/${uuid}/source`, {
            body,
            modified: new Date(),
            tags: {},
            type,
        })

    const setSubmission = (changes: { body?: Buffer; tags?: Record<string, string>; type?: string }) => {
        const upload = api.s3.objects.get(UPLOAD)!
        api.s3.objects.set(UPLOAD, { ...upload, ...changes, tags: { ...upload.tags, ...changes.tags } })
    }

    const addImage = async (specific: string) => {
        await api.admin.query(
            "INSERT INTO image (uuid, contributor_uuid, specific_uuid, license) VALUES ($1, $2, $3, $4)",
            [OTHER_IMAGE, CONTRIBUTOR, specific, CC0],
        )
        setImageFile(OTHER_IMAGE, svg('<rect width="50" height="50"/>'))
    }

    it("offers only tools marked as read-only", async () => {
        const { tools } = await client.listTools()
        expect(tools.length).toBeGreaterThan(10)
        expect(tools.filter(({ annotations }) => !annotations?.readOnlyHint)).toEqual([])
    })

    it("has a guide for each topic that the instructions mention", async () => {
        const topics = [...(client.getInstructions() ?? "").matchAll(/^- `(\w+)`:/gm)].map(([, topic]) => topic)
        expect(topics).toHaveLength(4)
        const { tools } = await client.listTools()
        for (const topic of topics) {
            const { content } = (await client.callTool({ arguments: { topic }, name: "read_guide" })) as {
                content: { text: string }[]
            }
            // Every tool that a guide names must exist.
            for (const [, name] of content[0].text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) {
                expect(tools.map(tool => tool.name)).toContain(name)
            }
        }
    })

    it("lists submissions, and gets one with its node and lineage", async () => {
        expect((await use("list_submissions")).data.items).toMatchObject([{ hash: HASH }])
        expect((await use("list_submissions", { status: "incomplete" })).data.items).toEqual([])
        const { data } = await use("get_submission", { hash: HASH })
        expect(data).toMatchObject({ contributor: { name: "Ann" }, node: { names: ["Chordata"], uuid: CHORDATA } })
        expect(data.lineage.map(({ name }: { name: string }) => name)).toEqual(["Chordata", "Animalia", "Pan-Biota"])
        expect(JSON.stringify(data)).not.toContain("ann@example.com")
    })

    it("finds the node of a submission by external link, or reports none", async () => {
        setSubmission({ tags: { identifier: "gbif.org/species/1" } })
        expect((await use("get_submission", { hash: HASH })).data.node.uuid).toBe(METAZOA)
        setSubmission({ tags: { identifier: "gbif.org/species/2" } })
        expect((await use("get_submission", { hash: HASH })).data).toMatchObject({ lineage: null, node: null })
    })

    it("searches nodes and resolves identifiers", async () => {
        expect((await use("search_nodes", { text: "chord" })).data.items).toMatchObject([{ uuid: CHORDATA }])
        const { data } = await use("resolve_identifiers", { identifiers: ["gbif.org/species/1", "gbif.org/species/2"] })
        expect(data.nodes["gbif.org/species/1"].uuid).toBe(METAZOA)
        expect(data.unlinked).toEqual(["gbif.org/species/2"])
    })

    it("gets a node with its relatives and links", async () => {
        const { data } = await use("get_node", { uuid: ANIMALIA })
        expect(data.fingerprint).toBeTruthy()
        expect(data.children.items).toMatchObject([{ names: ["Chordata"], uuid: CHORDATA }])
        expect((await use("get_node", { uuid: METAZOA })).data.externals.items).toMatchObject([{ objectID: "1" }])
    })

    it("finds the closest illustrated ancestor and the general nodes in use", async () => {
        expect((await use("get_node_illustration", { uuid: METAZOA })).data).toEqual({
            cladeImages: 0,
            closestIllustratedAncestor: { cladeImages: 1, node: { names: ["Pan-Biota"], parent: null, uuid: ROOT } },
            generalNodes: [],
            specificImages: 0,
        })
        const { data } = await use("get_node_illustration", { uuid: CHORDATA })
        expect(data).toMatchObject({ closestIllustratedAncestor: null, specificImages: 1 })
        expect(data.generalNodes).toMatchObject([{ images: 1, node: { uuid: ANIMALIA } }])
    })

    it("lists images of a clade", async () => {
        expect((await use("list_node_images", { uuid: ROOT })).data.items).toEqual([])
        expect((await use("list_node_images", { role: "clade", uuid: ROOT })).data.items).toMatchObject([
            { uuid: IMAGE },
        ])
    })

    it("draws a vector file at the size requested", async () => {
        setSubmission({ body: svg('<rect width="100" height="100"/>') })
        const { data, png } = await use("view_silhouette", { size: 400, target: { hash: HASH, type: "submission" } })
        expect(data.file).toMatchObject({ height: 100, type: "image/svg+xml", width: 200 })
        const { data: pixels, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
        expect([info.width, info.height]).toEqual([400, 200])
        expect(pixels[0]).toBe(0)
        expect(pixels[(info.width - 1) * info.channels]).toBe(255)
    })

    it("makes a white silhouette visible, and reports a blank one", async () => {
        const target = { hash: HASH, type: "submission" }
        setSubmission({ body: svg('<rect width="100" height="100" fill="#fff"/>') })
        expect((await use("view_silhouette", { target })).data.notes[0]).toMatch(/gray/)
        setSubmission({ body: svg("") })
        expect((await use("view_silhouette", { target })).data.notes[0]).toMatch(/blank/)
    })

    it("does not load files that an SVG refers to", async () => {
        const secret = fileURLToPath(new URL("fixture.png", `file://${process.env.CURATE_LOG_DIR}/`))
        await mkdir(process.env.CURATE_LOG_DIR!, { recursive: true })
        await writeFile(
            secret,
            await sharp({ create: { background: "#000", channels: 3, height: 10, width: 10 } })
                .png()
                .toBuffer(),
        )
        setSubmission({ body: svg(`<image href="file://${secret}" width="100" height="100"/>`) })
        const { data } = await use("view_silhouette", { target: { hash: HASH, type: "submission" } })
        expect(data.notes[0]).toMatch(/blank/)
    })

    it("compares a submission with images of the same taxon, then of close relatives", async () => {
        setSubmission({ body: svg('<rect width="100" height="100"/>') })
        setImageFile(IMAGE, svg('<circle cx="50" cy="50" r="40"/>'))
        await addImage(METAZOA)
        const { data, png } = await use("compare_silhouettes", { subject: { hash: HASH, type: "submission" } })
        expect(data.items).toMatchObject([
            { hash: HASH, number: 1 },
            { number: 2, relation: "same specific node", uuid: IMAGE },
            { number: 3, relation: "closest illustrated supertaxon", uuid: OTHER_IMAGE },
        ])
        expect(data.notShown).toBe(0)
        expect(data.items[0].outlineMatch).toBeUndefined()
        // The square matches the square, but not the circle.
        expect(data.items[2].outlineMatch.percent).toBeGreaterThanOrEqual(99)
        expect(data.items[1].outlineMatch.percent).toBeLessThan(95)
        expect((await sharp(png).metadata()).width).toBeGreaterThan(900)
    })

    it("compares a submission of a taxon without a node with images of its closest supertaxon", async () => {
        setImageFile(IMAGE, svg('<circle cx="50" cy="50" r="40"/>'))
        await addImage(METAZOA)
        const args = { subject: { hash: HASH, type: "submission" } }
        const expected = [
            { hash: HASH, number: 1 },
            { number: 2, relation: "closest supertaxon in the source data", uuid: OTHER_IMAGE },
        ]
        const { fetch } = globalThis
        const usage = { key: 2, kingdom: "Animalia", kingdomKey: 1, scientificName: "Zoon" }
        let status = 200
        vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) =>
            String(args[0]).startsWith("https://api.gbif.org/") ? Response.json(usage, { status }) : fetch(...args),
        )
        setSubmission({
            body: svg('<rect width="100" height="100"/>'),
            tags: { identifier: "gbif.org/species/2" },
        })
        try {
            expect((await use("compare_silhouettes", args)).data.items.slice(0, 2)).toMatchObject(expected)
            status = 500
            expect((await use("compare_silhouettes", args)).data).toMatchObject({
                items: [{ hash: HASH }],
                note: expect.any(String),
            })
        } finally {
            vi.unstubAllGlobals()
        }
        // A new name comes with the identifier of its parent.
        setSubmission({ tags: { identifier: "gbif.org/species/1", newTaxonName: "Zoon" } })
        expect((await use("compare_silhouettes", args)).data.items.slice(0, 2)).toMatchObject(expected)
    })

    it("does not compare an image with itself, and copes with a missing file", async () => {
        setImageFile(IMAGE, svg('<circle cx="50" cy="50" r="40"/>'))
        const subject = { type: "image", uuid: IMAGE }
        expect((await use("compare_silhouettes", { subject })).data.items).toHaveLength(1)
        await addImage(CHORDATA)
        api.s3.objects.delete(`source-images.phylopic.org/images/${OTHER_IMAGE}/source`)
        const { data, png } = await use("compare_silhouettes", { subject })
        expect(data.items[1]).toMatchObject({ error: expect.any(String), uuid: OTHER_IMAGE })
        expect(png).toBeDefined()
    })

    it("reports errors as messages", async () => {
        expect((await use("get_node", { uuid: OTHER_IMAGE })).error).toMatch(/Not found/)
        const unauthorized = await connect("wrong")
        const result = await unauthorized.callTool({ arguments: {}, name: "get_status" })
        expect(result).toMatchObject({ content: [{ text: expect.stringMatching(/token/) }], isError: true })
        await unauthorized.close()
        expect(() => new CurationAPI("https://example.com", "test")).toThrow("on this machine")
    })

    it("starts from the command line", async () => {
        const { port } = http.address() as AddressInfo
        const spawned = new Client({ name: "test", version: "0" })
        await spawned.connect(
            new StdioClientTransport({
                args: [fileURLToPath(new URL("../mcp/stdio.mts", import.meta.url))],
                command: process.execPath,
                env: { CURATE_API_TOKEN: "test", CURATE_API_URL: `http://127.0.0.1:${port}` },
            }),
        )
        const result = await spawned.callTool({ arguments: {}, name: "get_status" })
        expect(result).toMatchObject({ content: [{ text: expect.stringContaining("local") }] })
        await spawned.close()
    })

    it("never sent anything but reads", () => {
        expect([...methods]).toEqual(["GET"])
    })
})
