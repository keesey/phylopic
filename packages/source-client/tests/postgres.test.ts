import { describe, expect, it } from "vitest"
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

    // Known defects, to be fixed in the curation API work. Each `it.fails` states the behavior we want, and starts
    // failing once the defect is fixed; change it to `it` then.
    describe("known defects", () => {
        it.fails("refuses a parent that would create a cycle", async () => {
            await expect(source.client.node(PARENT).patch({ parent: CHILD })).rejects.toThrow()
        })

        it.fails("reads a lineage that contains a cycle without hanging", async () => {
            await source.admin.query("UPDATE node SET parent_uuid=$1 WHERE uuid=$2", [CHILD, PARENT])
            await source.client.node(CHILD).lineage.page()
        })

        it.fails("restores a deleted external link", async () => {
            const external = source.client.external("gbif.org", "species", "1")
            await external.delete()
            expect(await external.isRestorable()).toBe(true)
        })

        it.fails("re-adds a deleted external link", async () => {
            const external = source.client.external("gbif.org", "species", "1")
            const value = await external.get()
            await external.delete()
            await external.put(value)
        })

        it.fails("leaves no partial changes when a merge fails", async () => {
            // The redirect insert fails after the images, links and children have moved.
            await source.admin.query(
                "INSERT INTO external (authority, namespace, object_id, node_uuid, title, disabled) VALUES ('phylopic.org', 'nodes', $1, $2, 'x', 1::bit)",
                [OTHER, ROOT],
            )
            await source.client
                .node(PARENT)
                .absorb(OTHER)
                .catch(() => undefined)
            expect((await source.client.image(IMAGE).get()).general).toBe(OTHER)
        })

        it.fails("updates the modified time when a node is patched", async () => {
            const before = (await source.client.node(CHILD).get()).modified
            await source.client.node(CHILD).patch({ names: name("Chordates") })
            expect((await source.client.node(CHILD).get()).modified).not.toBe(before)
        })
    })
})
