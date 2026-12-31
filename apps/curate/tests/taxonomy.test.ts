import { afterEach, describe, expect, it, vi } from "vitest"
import { isTrinomial } from "~/taxonomy/names"
import { ANIMALIA, call, CHORDATA, IMAGE, METAZOA, read, REASON, ROOT, useAPI } from "./setup"

const patchNode = async (uuid: string, data: object, more: object = REASON) =>
    call("nodes/[uuid]/index", {
        body: { data, fingerprint: (await read("nodes", uuid)).fingerprint, ...more },
        method: "PATCH",
        query: { uuid },
    })

const merge = async (conserved: string, suppressed: string) =>
    call("nodes/[uuid]/merge", {
        body: {
            fingerprint: (await read("nodes", conserved)).fingerprint,
            suppressed,
            suppressedFingerprint: (await read("nodes", suppressed)).fingerprint,
            ...REASON,
        },
        method: "POST",
        query: { uuid: conserved },
    })

const undo = (id: string) => call("operations/[id]/undo", { body: REASON, method: "POST", query: { id } })

describe("taxonomy", () => {
    const source = useAPI()
    afterEach(() => vi.unstubAllGlobals())

    const snapshot = async () => ({
        externals: (await source.admin.query("SELECT * FROM external WHERE disabled=0::bit ORDER BY object_id")).rows,
        images: (await source.admin.query("SELECT uuid, specific_uuid, general_uuid FROM image ORDER BY uuid")).rows,
        nodes: (await source.admin.query("SELECT uuid, names, parent_uuid, disabled FROM node ORDER BY uuid")).rows,
    })

    it("edits names given as text, and logs the change", async () => {
        const { body, status } = await patchNode(CHORDATA, { names: ["Chordata Haeckel 1874", "chordates"] })
        expect(status).toBe(200)
        const { data } = await read("nodes", CHORDATA)
        expect(data.names[0].map((part: { text: string }) => part.text)).toContain("Chordata")
        expect(data.names[1]).toEqual([{ class: "vernacular", text: "chordates" }])
        const log = await call("operations/[id]/index", { query: { id: body.operationID } })
        expect(log.body).toMatchObject({ operation: "edit-node", reason: "Test.", status: "committed" })
        expect(log.body.changes[0].after).toEqual(data)
    })

    it("requires a reason, a fingerprint, and known fields", async () => {
        expect((await patchNode(CHORDATA, { names: ["X"] }, {})).status).toBe(400)
        expect((await patchNode(CHORDATA, { name: "X" })).status).toBe(400)
        expect((await patchNode(CHORDATA, { names: ["X"] }, { ...REASON, fingerprint: undefined })).status).toBe(428)
    })

    it("refuses an edit based on an outdated read", async () => {
        const { fingerprint } = await read("nodes", CHORDATA)
        expect((await patchNode(CHORDATA, { names: ["Chordata", "chordates"] })).status).toBe(200)
        const { body, status } = await patchNode(CHORDATA, { names: ["Chordata"] }, { ...REASON, fingerprint })
        expect(status).toBe(409)
        expect(body.current.data.names).toHaveLength(2)
    })

    it("lets only one of two simultaneous edits succeed", async () => {
        const { fingerprint } = await read("nodes", CHORDATA)
        const results = await Promise.all(
            ["a", "b"].map(name => patchNode(CHORDATA, { names: ["Chordata", name] }, { ...REASON, fingerprint })),
        )
        expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
    })

    it("waits for an operation in another process", async () => {
        const { fingerprint } = await read("nodes", CHORDATA)
        await source.admin.query("SELECT pg_advisory_lock(hashtext('phylopic-curate'))")
        const editing = patchNode(CHORDATA, { names: ["Chordata", "chordates"] }, { ...REASON, fingerprint })
        const early = await Promise.race([editing, new Promise(resolve => setTimeout(resolve, 500, "waiting"))])
        expect(early).toBe("waiting")
        await source.admin.query("SELECT pg_advisory_unlock(hashtext('phylopic-curate'))")
        expect((await editing).status).toBe(200)
    })

    it("previews a change without making or logging it", async () => {
        const before = await snapshot()
        const { body, status } = await patchNode(CHORDATA, { parent: ROOT }, { dryRun: true })
        // The image's general node is Animalia, so this would break it.
        expect(status).toBe(409)
        expect(body.images).toEqual([IMAGE])
        const allowed = await patchNode(METAZOA, { parent: ANIMALIA }, { dryRun: true })
        expect(allowed.body).toMatchObject({ dryRun: true })
        expect(allowed.body.changes[0]).toMatchObject({ after: { parent: ANIMALIA }, before: { parent: ROOT } })
        expect(await snapshot()).toEqual(before)
        expect((await call("operations/index")).body.items).toEqual([])
    })

    it("refuses cycles, a second root, and missing parents", async () => {
        expect((await patchNode(ANIMALIA, { parent: CHORDATA })).status).toBe(400)
        expect((await patchNode(ANIMALIA, { parent: null })).status).toBe(400)
        expect((await patchNode(ROOT, { parent: ANIMALIA })).status).toBe(409)
        expect((await patchNode(ANIMALIA, { parent: "99999999-9999-4999-8999-999999999999" })).status).toBe(404)
    })

    it("merges nodes, then undoes it completely", async () => {
        const before = await snapshot()
        const { body, status } = await merge(METAZOA, ANIMALIA)
        expect(status).toBe(200)
        expect((await read("nodes", CHORDATA)).data.parent).toBe(METAZOA)
        expect((await read("images", IMAGE)).data.general).toBe(METAZOA)
        expect((await undo(body.operationID)).body.result.skipped).toEqual([])
        expect(await snapshot()).toEqual(before)
    })

    it("undoes a merge of an ancestor into its descendant", async () => {
        await call("images/[uuid]/index", {
            body: { data: { general: null }, fingerprint: (await read("images", IMAGE)).fingerprint, ...REASON },
            method: "PATCH",
            query: { uuid: IMAGE },
        })
        const created = await call("nodes/index", {
            body: { names: ["Mammalia"], parent: CHORDATA, ...REASON },
            method: "POST",
        })
        const before = await snapshot()
        const { body, status } = await merge(created.body.result.node, ANIMALIA)
        expect(status).toBe(200)
        expect((await undo(body.operationID)).status).toBe(200)
        expect(await snapshot()).toEqual(before)
    })

    it("skips records edited since when undoing", async () => {
        const { body } = await merge(METAZOA, ANIMALIA)
        await patchNode(METAZOA, { names: ["Metazoa", "animals"] })
        const undone = await undo(body.operationID)
        expect(undone.body.result.skipped).toEqual([`node ${METAZOA}`])
        expect((await read("nodes", METAZOA)).data.names).toHaveLength(2)
        expect((await read("nodes", CHORDATA)).data.parent).toBe(ANIMALIA)
    })

    it("splits a node, then undoes it", async () => {
        await patchNode(ANIMALIA, { names: ["Animalia", "Zoa"] })
        const before = await snapshot()
        const { body, status } = await call("nodes/[uuid]/split", {
            body: { fingerprint: (await read("nodes", ANIMALIA)).fingerprint, names: ["Zoa"], ...REASON },
            method: "POST",
            query: { uuid: ANIMALIA },
        })
        expect(status).toBe(200)
        expect((await read("nodes", body.result.node)).data.parent).toBe(ROOT)
        expect((await undo(body.operationID)).status).toBe(200)
        expect((await snapshot()).nodes.filter(({ disabled }) => disabled === "0")).toEqual(before.nodes)
    })

    it("refuses to delete a node in use", async () => {
        const { body, status } = await call("nodes/[uuid]/index", {
            body: { fingerprint: (await read("nodes", ANIMALIA)).fingerprint, ...REASON },
            method: "DELETE",
            query: { uuid: ANIMALIA },
        })
        expect(status).toBe(409)
        expect(body.dependents).toEqual({ children: 1, externals: 0, images: 1 })
    })

    it("imports a taxon under its closest linked ancestor, and refuses one without any", async () => {
        const usage = {
            canonicalName: "Porifera",
            key: 105,
            kingdom: "Animalia",
            kingdomKey: 1,
            scientificName: "Porifera",
        }
        vi.stubGlobal("fetch", async () => Response.json(usage))
        const request = { body: { identifier: "gbif.org/species/105", ...REASON }, method: "POST" }
        const { body } = await call("nodes/import", request)
        expect((await read("nodes", body.result.node)).data.parent).toBe(METAZOA)
        const again = await call("nodes/import", request)
        expect(again.body).toMatchObject({ changes: [], result: { node: body.result.node } })
        vi.stubGlobal("fetch", async () => Response.json({ ...usage, key: 6, kingdomKey: 6 }))
        const orphan = await call("nodes/import", { ...request, body: { identifier: "gbif.org/species/6", ...REASON } })
        expect(orphan.status).toBe(409)
    })

    it("refuses to import a synonym, and names the accepted taxon", async () => {
        const usage = { accepted: "Metazoa", acceptedKey: 1, kingdom: "Animalia", kingdomKey: 1, scientificName: "Zoa" }
        vi.stubGlobal("fetch", async () => Response.json({ ...usage, key: 9 }))
        const body = { identifier: "gbif.org/species/9", ...REASON }
        const result = await call("nodes/import", { body, method: "POST" })
        expect(result).toMatchObject({ body: { accepted: "gbif.org/species/1" }, status: 409 })
        // One that is already linked is not a problem.
        vi.stubGlobal("fetch", async () => Response.json({ ...usage, acceptedKey: 2, key: 1 }))
        const linked = await call("nodes/import", {
            body: { ...body, identifier: "gbif.org/species/1" },
            method: "POST",
        })
        expect(linked.status).toBe(200)
    })

    it("leaves subspecies out of the synonyms of a species from the Open Tree of Life", async () => {
        const lineage = [{ name: "Zoon", ott_id: 5, synonyms: ["Zoum"], unique_name: "Zoon" }]
        const species = {
            name: "Zoon album",
            ott_id: 6,
            synonyms: ["Zoum album", "Zoon album minus", "Zoon (Zoon) album var. minus", "Zoon album de Vries"],
            unique_name: "Zoon album",
        }
        const subspecies = {
            name: "Zoon album minus",
            ott_id: 7,
            synonyms: ["Zoum album minus", "Zoon minus"],
            unique_name: "Zoon album minus",
        }
        vi.stubGlobal("fetch", async (_url: string, { body }: { body: string }) =>
            Response.json(
                JSON.parse(body).ott_id === 7
                    ? { ...subspecies, lineage: [species, ...lineage] }
                    : { ...species, lineage },
            ),
        )
        const { body } = await call("taxa/lineage", { query: { identifier: "opentreeoflife.org/taxonomy/7" } })
        expect(body.items.map(({ names }: { names: string[] }) => names)).toEqual([
            ["Zoon album minus", "Zoum album minus", "Zoon minus"],
            ["Zoon album", "Zoum album", "Zoon album de Vries"],
            ["Zoon", "Zoum"],
        ])
    })

    it("recognizes trinomials", () => {
        for (const name of ["Canis lupus dingo", "Felis leo subsp. persica Meyer 1826", "Quercus robur f. alba"]) {
            expect(isTrinomial(name), name).toBe(true)
        }
        for (const name of [
            "Canis",
            "Canis lupus",
            "Canis (Canis) lupus",
            "Canis lupus Linnaeus 1758",
            "Mentha × piperita",
            "Tobacco mosaic virus",
            "Zoon album van der Berg",
            "African pygmy",
        ]) {
            expect(isTrinomial(name), name).toBe(false)
        }
    })

    it("searches external databases, reporting one that fails", async () => {
        vi.stubGlobal("fetch", async (url: string) => {
            if (url.includes("gbif")) {
                return Response.json({
                    results: [
                        { canonicalName: "Metazoa alba", key: 3, scientificName: "Metazoa alba" },
                        { canonicalName: "Metazoa", key: 1, kingdom: "Animalia", scientificName: "Metazoa Haeckel" },
                    ],
                })
            }
            if (url.includes("paleobiodb")) {
                return Response.json({
                    records: [{ acc: "txn:7", acn: "Animalia", nam: "Metazoa", oid: "txn:8", rnk: 23 }],
                })
            }
            if (url.includes("ncbi")) {
                return Response.json({
                    reports: [
                        { taxonomy: { current_scientific_name: { name: "Animalia" }, rank: "NO_RANK", tax_id: 4 } },
                    ],
                })
            }
            return new Response("", { status: 500 })
        })
        const { body } = await call("taxa/search", { query: { text: "metazoa" } })
        expect(body.items).toMatchObject([
            { identifier: "gbif.org/species/1", node: { uuid: METAZOA } },
            { identifier: "gbif.org/species/3", node: null },
            {
                accepted: { name: "Animalia" },
                identifier: "ncbi.nlm.nih.gov/taxid/4",
                name: "metazoa",
                rank: "no rank",
            },
            { accepted: { identifier: "paleobiodb.org/txn/7", name: "Animalia" }, identifier: "paleobiodb.org/txn/8" },
        ])
        expect(body.unavailable).toMatchObject([{ authority: "opentreeoflife.org" }])
    })

    it("gets a lineage from NCBI, following an ID that was merged into another", async () => {
        vi.stubGlobal("fetch", async (url: string) =>
            Response.json({
                taxonomy_nodes: url.endsWith("/12")
                    ? [{ taxonomy: { lineage: [1, 131567, 20, 21], organism_name: "Zoon", tax_id: 13 } }]
                    : [
                          { taxonomy: { organism_name: "Zoa", tax_id: 20 } },
                          { taxonomy: { organism_name: "Zoonidae", tax_id: 21 } },
                      ],
            }),
        )
        const { body } = await call("taxa/lineage", { query: { identifier: "ncbi.nlm.nih.gov/taxid/12" } })
        expect(body.accepted).toEqual({ identifier: "ncbi.nlm.nih.gov/taxid/13", name: "Zoon" })
        expect(body.items.map(({ names }: { names: string[] }) => names[0])).toEqual(["Zoon", "Zoonidae", "Zoa"])
        const named = await call("taxa/lineage", { query: { identifier: "ncbi.nlm.nih.gov/taxid/Zoon" } })
        expect(named.status).toBe(404)
    })

    it("gets an external lineage with linked nodes", async () => {
        vi.stubGlobal("fetch", async () =>
            Response.json({
                genus: "Zoon",
                genusKey: 5,
                key: 5,
                kingdom: "Metazoa",
                kingdomKey: 1,
                scientificName: "Zoon",
            }),
        )
        const { body } = await call("taxa/lineage", { query: { identifier: "gbif.org/species/5" } })
        expect(body.items).toMatchObject([
            { identifier: "gbif.org/species/5", node: null },
            { identifier: "gbif.org/species/1", node: { uuid: METAZOA } },
        ])
    })

    it("deletes and re-adds an external link", async () => {
        const query = { authority: "gbif.org", namespace: "species", objectID: "1" }
        const route = "externals/[authority]/[namespace]/[objectID]"
        const { fingerprint } = (await call(route, { query })).body
        expect((await call(route, { body: { fingerprint, ...REASON }, method: "DELETE", query })).status).toBe(200)
        const put = { body: { node: ANIMALIA, title: "Animalia", ...REASON }, method: "PUT", query }
        expect((await call(route, put)).status).toBe(200)
        expect((await call(route, { query })).body.data).toMatchObject({ node: ANIMALIA })
        expect((await call(route, put)).status).toBe(428)
    })
})
