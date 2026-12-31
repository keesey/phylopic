import { describe, expect, it } from "vitest"
import { transact } from "../src/index"
import { CHILD, CONTRIBUTOR, IMAGE, name, NEW, OTHER, PARENT, ROOT, useSource } from "./setup"

const NOW = "2026-01-01T00:00:00.000Z"

describe("Postgres writes", () => {
    const source = useSource()

    it("creates and reads a node", async () => {
        const node = { created: NOW, modified: NOW, names: name("Mammalia"), parent: CHILD, uuid: NEW }
        await source.client.node(NEW).put(node)
        expect(await source.client.node(NEW).get()).toMatchObject({ names: node.names, parent: CHILD, uuid: NEW })
    })

    it("patches only the given fields", async () => {
        await source.client.image(IMAGE).patch({ attribution: "Ann", unlisted: true })
        expect(await source.client.image(IMAGE).get()).toMatchObject({
            attribution: "Ann",
            contributor: CONTRIBUTOR,
            general: OTHER,
            specific: CHILD,
            unlisted: true,
        })
    })

    it("soft-deletes and restores a node", async () => {
        const node = source.client.node(CHILD)
        await node.delete()
        expect(await node.exists()).toBe(false)
        expect((await source.admin.query("SELECT 1 FROM node WHERE uuid=$1", [CHILD])).rowCount).toBe(1)
        await node.restore()
        expect(await node.exists()).toBe(true)
    })

    it("lists a node's lineage, leafward to rootward", async () => {
        const { items } = await source.client.node(CHILD).lineage.page()
        expect(items.map(({ uuid }) => uuid)).toEqual([CHILD, PARENT, ROOT])
    })

    it("does not let the editorial role delete rows", async () => {
        const { rows } = await source.admin.query(
            "SELECT has_table_privilege('phylopic_source', 'public.node', 'DELETE') AS allowed",
        )
        expect(rows).toEqual([{ allowed: false }])
    })

    it("merges a node: moves its images, links and children, and leaves a redirect", async () => {
        await source.client.node(CHILD).patch({ parent: OTHER })
        await source.client.node(PARENT).absorb(OTHER)
        expect((await source.client.node(PARENT).get()).names).toEqual([...name("Animalia"), ...name("Metazoa")])
        expect((await source.client.node(CHILD).get()).parent).toBe(PARENT)
        expect((await source.client.image(IMAGE).get()).general).toBe(PARENT)
        expect(await source.client.external("gbif.org", "species", "1").get()).toMatchObject({ node: PARENT })
        expect(await source.client.external("phylopic.org", "nodes", OTHER).get()).toMatchObject({ node: PARENT })
        expect(await source.client.node(OTHER).exists()).toBe(false)
    })

    it("merges a parent into its own child without creating a cycle", async () => {
        await source.client.node(CHILD).absorb(PARENT)
        expect((await source.client.node(CHILD).get()).parent).toBe(ROOT)
    })

    it("splits names and links into a new sibling", async () => {
        const names = [...name("Metazoa"), ...name("Animalia sensu lato")]
        await source.client.node(OTHER).patch({ names })
        await source.client
            .node(OTHER)
            .split(NEW, name("Animalia sensu lato"), [{ authority: "gbif.org", namespace: "species", objectID: "1" }])
        expect((await source.client.node(OTHER).get()).names).toEqual(name("Metazoa"))
        expect(await source.client.node(NEW).get()).toMatchObject({
            names: name("Animalia sensu lato"),
            parent: ROOT,
        })
        expect(await source.client.external("gbif.org", "species", "1").get()).toMatchObject({ node: NEW })
    })

    it("refuses a parent that would create a cycle", async () => {
        await expect(source.client.node(PARENT).patch({ parent: CHILD })).rejects.toThrow("descendant")
        await expect(source.client.node(PARENT).patch({ parent: PARENT })).rejects.toThrow("descendant")
        expect((await source.client.node(PARENT).get()).parent).toBe(ROOT)
    })

    it("reads a lineage that contains a cycle", async () => {
        await source.admin.query("UPDATE node SET parent_uuid=$1 WHERE uuid=$2", [CHILD, PARENT])
        const { items } = await source.client.node(CHILD).lineage.page()
        expect(items.map(({ uuid }) => uuid)).toEqual([CHILD, PARENT])
        expect(await source.client.node(CHILD).lineage.totalItems()).toBe(2)
    })

    it("restores a deleted external link", async () => {
        const external = source.client.external("gbif.org", "species", "1")
        await external.delete()
        expect(await external.exists()).toBe(false)
        expect(await external.isRestorable()).toBe(true)
        expect(await external.restore()).toMatchObject({ node: OTHER })
    })

    it("re-adds a deleted external link", async () => {
        const external = source.client.external("gbif.org", "species", "1")
        const value = await external.get()
        await external.delete()
        await external.put({ ...value, node: CHILD })
        expect(await external.get()).toMatchObject({ node: CHILD })
    })

    it("leaves no partial changes when a merge fails", async () => {
        // Rejects the redirect, which is written after the images, links and children have moved.
        await source.admin.query("ALTER TABLE external ADD CONSTRAINT fail CHECK (authority <> 'phylopic.org')")
        try {
            await expect(source.client.node(PARENT).absorb(OTHER)).rejects.toThrow()
        } finally {
            await source.admin.query("ALTER TABLE external DROP CONSTRAINT fail")
        }
        expect((await source.client.image(IMAGE).get()).general).toBe(OTHER)
        expect((await source.client.node(PARENT).get()).names).toEqual(name("Animalia"))
    })

    it("merges a distant ancestor into its descendant without creating a cycle", async () => {
        await source.client
            .node(NEW)
            .put({ created: NOW, modified: NOW, names: name("Mammalia"), parent: CHILD, uuid: NEW })
        await source.client.node(NEW).absorb(PARENT)
        const { items } = await source.client.node(CHILD).lineage.page()
        expect(items.map(({ uuid }) => uuid)).toEqual([CHILD, NEW, ROOT])
    })

    it("updates the modified time when a record is patched", async () => {
        const before = (await source.client.node(CHILD).get()).modified
        await source.client.node(CHILD).patch({ names: name("Chordates") })
        expect((await source.client.node(CHILD).get()).modified > before).toBe(true)
    })

    it("moves children and images in a split, and refuses those of other nodes", async () => {
        const names = [...name("Animalia"), ...name("Zoa")]
        await source.client.node(PARENT).patch({ names })
        await source.client.image(IMAGE).patch({ general: null, specific: PARENT })
        await expect(source.client.node(PARENT).split(NEW, name("Zoa"), [], { children: [OTHER] })).rejects.toThrow(
            OTHER,
        )
        expect(await source.client.node(NEW).exists()).toBe(false)
        await source.client.node(PARENT).split(NEW, name("Zoa"), [], { children: [CHILD], images: [IMAGE] })
        expect((await source.client.node(CHILD).get()).parent).toBe(NEW)
        expect((await source.client.image(IMAGE).get()).specific).toBe(NEW)
    })

    it("lists images of a clade, even if there is a cycle", async () => {
        const count = async (uuid: string) => {
            const { clade } = source.client.node(uuid).images
            const { items } = await clade.page()
            expect(items).toHaveLength(await clade.totalItems())
            return items.length
        }
        await source.client.image(IMAGE).patch({ general: null, specific: CHILD })
        expect(await count(CHILD)).toBe(1)
        expect(await count(ROOT)).toBe(1)
        expect(await count(OTHER)).toBe(0)
        await source.admin.query("UPDATE node SET parent_uuid=$1 WHERE uuid=$2", [CHILD, PARENT])
        expect(await count(PARENT)).toBe(1)
    })

    it("finds images whose general node is outside their lineage", async () => {
        expect(await source.client.images.misgeneralized()).toEqual([IMAGE])
        await source.client.image(IMAGE).patch({ general: ROOT })
        expect(await source.client.images.misgeneralized()).toEqual([])
    })

    it("rolls back a transaction, including nested ones", async () => {
        await expect(
            transact(source.provider, async () => {
                await source.client.node(CHILD).patch({ parent: OTHER })
                throw new Error("stop")
            }),
        ).rejects.toThrow("stop")
        expect((await source.client.node(CHILD).get()).parent).toBe(PARENT)
    })
})
