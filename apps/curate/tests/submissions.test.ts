import { describe, expect, it, vi } from "vitest"
import { ANIMALIA, call, CHORDATA, CONTRIBUTOR, HASH, IMAGE, METAZOA, read, REASON, UPLOAD, useAPI } from "./setup"

const query = { hash: HASH }
const getFingerprint = async () => (await call("submissions/[hash]/index", { query })).body.fingerprint as string
const post = async (action: "accept" | "reject", body: object = {}) =>
    call(`submissions/[hash]/${action}`, {
        body: { fingerprint: await getFingerprint(), ...REASON, ...body },
        method: "POST",
        query,
    })
const patch = async (data: object) =>
    call("submissions/[hash]/index", {
        body: { data, fingerprint: await getFingerprint(), ...REASON },
        method: "PATCH",
        query,
    })

describe("submissions and images", () => {
    const source = useAPI()

    it("lists submissions by status", async () => {
        expect((await call("submissions/index", { query: { status: "submitted" } })).body.items).toMatchObject([
            { hash: HASH },
        ])
        expect((await call("submissions/index", { query: { status: "incomplete" } })).body.items).toEqual([])
    })

    it("accepts a submission", async () => {
        const { body, status } = await post("accept", { general: ANIMALIA })
        expect(status).toBe(200)
        const { image } = body.result
        expect((await read("images", image)).data).toMatchObject({
            contributor: CONTRIBUTOR,
            general: ANIMALIA,
            specific: CHORDATA,
        })
        expect(source.s3.objects.has(`source-images.phylopic.org/images/${image}/source`)).toBe(true)
        expect(source.s3.objects.has(UPLOAD)).toBe(false)
    })

    it("creates a node for a new taxon, once", async () => {
        await patch({ newTaxonName: "Mammalia Linnaeus 1758" })
        const upload = source.s3.objects.get(UPLOAD)!
        const { body } = await post("accept")
        expect((await read("nodes", body.result.node)).data.parent).toBe(CHORDATA)
        await call("images/[uuid]/index", {
            body: { fingerprint: (await read("images", body.result.image)).fingerprint, ...REASON },
            method: "DELETE",
            query: { uuid: body.result.image },
        })
        source.s3.objects.set(UPLOAD, upload)
        const again = await post("accept")
        expect(again.status).toBe(409)
        expect(again.body.node.uuid).toBe(body.result.node)
    })

    it("does not accept a submission twice if it could not be removed", async () => {
        const upload = source.s3.objects.get(UPLOAD)!
        const { body } = await post("accept")
        source.s3.objects.set(UPLOAD, upload)
        const again = await post("accept")
        expect(again.status).toBe(409)
        expect(again.body.image).toBe(body.result.image)
    })

    it("previews an acceptance without touching storage", async () => {
        const keys = [...source.s3.objects.keys()]
        const { body } = await post("accept", { dryRun: true })
        expect(body.changes).toHaveLength(1)
        expect([...source.s3.objects.keys()]).toEqual(keys)
        expect((await source.admin.query("SELECT 1 FROM image")).rowCount).toBe(1)
    })

    it("refuses an unfinished submission, or a general node outside the lineage", async () => {
        expect((await post("accept", { general: METAZOA })).status).toBe(400)
        await patch({ status: "incomplete" })
        expect((await post("accept")).status).toBe(409)
    })

    it("rolls back an acceptance if the file cannot be copied", async () => {
        const objects = source.s3.objects
        const get = objects.get.bind(objects)
        const accepting = post("accept")
        // The submission stays readable, but its file cannot be copied.
        const set = vi.spyOn(objects, "set").mockImplementation(() => {
            throw new Error("Storage is full.")
        })
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
        try {
            expect((await accepting).status).toBe(500)
        } finally {
            set.mockRestore()
            error.mockRestore()
        }
        expect(get(UPLOAD)).toBeDefined()
        expect((await source.admin.query("SELECT 1 FROM image")).rowCount).toBe(1)
        expect((await call("operations/index")).body.items).toMatchObject([{ status: "failed" }])
    })

    it("rejects a submission, keeping the email but never the address", async () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => undefined)
        const { body, status } = await post("reject", { email: { body: "Sorry.", subject: "Your submission" } })
        info.mockRestore()
        expect(status).toBe(200)
        expect(body.warnings[0]).toContain("local mode")
        expect(source.s3.objects.has(UPLOAD)).toBe(false)
        const log = await call("operations/[id]/index", { query: { id: body.operationID } })
        expect(log.body).toMatchObject({ result: { email: { body: "Sorry." } }, undoable: false })
        expect(JSON.stringify([body, log.body])).not.toContain("ann@example.com")
    })

    it("undoes an edit to a submission", async () => {
        const { body } = await patch({ sponsor: "Bo" })
        await call("operations/[id]/undo", { body: REASON, method: "POST", query: { id: body.operationID } })
        expect((await call("submissions/[hash]/index", { query })).body.data.sponsor).toBeNull()
    })

    it("clears the general node when the specific node changes", async () => {
        const { fingerprint } = await read("images", IMAGE)
        await call("images/[uuid]/index", {
            body: { data: { specific: METAZOA }, fingerprint, ...REASON },
            method: "PATCH",
            query: { uuid: IMAGE },
        })
        expect((await read("images", IMAGE)).data).toMatchObject({ general: null, specific: METAZOA })
    })

    it("requires attribution when the license does", async () => {
        const { fingerprint } = await read("images", IMAGE)
        const { body, status } = await call("images/[uuid]/index", {
            body: { data: { license: "https://creativecommons.org/licenses/by/4.0/" }, fingerprint, ...REASON },
            method: "PATCH",
            query: { uuid: IMAGE },
        })
        expect(status).toBe(400)
        expect(body.faults[0].field).toBe("attribution")
    })

    it("replaces an image file, checking its format", async () => {
        const { fingerprint } = await read("images", IMAGE)
        const put = (data: string, type: string) =>
            call("images/[uuid]/file", {
                body: { data: Buffer.from(data).toString("base64"), fingerprint, type, ...REASON },
                method: "PUT",
                query: { uuid: IMAGE },
            })
        expect((await put("<svg></svg>", "image/png")).status).toBe(400)
        const unsafe = "<svg><foreignObject><svg><path d='M0 0h1'/></svg></foreignObject></svg>"
        expect((await put(unsafe, "image/svg+xml")).body.message).toContain("blank")
        expect((await put('<svg xmlns="http://www.w3.org/2000/svg"></svg>', "image/svg+xml")).status).toBe(200)
        const file = await call("images/[uuid]/file", { query: { uuid: IMAGE } })
        expect(file.headers["content-type"]).toBe("image/svg+xml")
    })

    it("hides contributors' email addresses, and keeps them when editing", async () => {
        const { data, fingerprint } = await read("contributors", CONTRIBUTOR)
        expect(data).toMatchObject({ hasEmailAddress: true, name: "Ann" })
        expect(JSON.stringify((await call("contributors/index")).body)).not.toContain("example.com")
        const { body } = await call("contributors/[uuid]/index", {
            body: { data: { name: "Anne" }, fingerprint, ...REASON },
            method: "PATCH",
            query: { uuid: CONTRIBUTOR },
        })
        await call("operations/[id]/undo", { body: REASON, method: "POST", query: { id: body.operationID } })
        const { rows } = await source.admin.query("SELECT name, email FROM contributor")
        expect(rows).toEqual([{ email: "ann@example.com", name: "Ann" }])
    })

    it("does not reach fundraiser storage in local mode", async () => {
        vi.stubEnv("KV_REST_API_URL", "https://example.com")
        vi.stubEnv("KV_REST_API_TOKEN", "x")
        expect((await call("fundraiser")).status).toBe(503)
        vi.unstubAllEnvs()
    })

    it("refuses unsupported methods", async () => {
        expect((await call("status", { method: "POST" })).status).toBe(405)
        expect((await call("status")).body).toEqual({ mode: "local", nodes: 4, submissions: 1 })
    })
})
