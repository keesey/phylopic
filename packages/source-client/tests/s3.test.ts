import type { Submission } from "@phylopic/source-models"
import { beforeEach, describe, expect, it } from "vitest"
import { CONTRIBUTOR, IMAGE, NEW, useSource } from "./setup"

const HASH = "a".repeat(64)
const UPLOAD = `uploads.phylopic.org/files/${HASH}`
const PNG = Buffer.from("not really a PNG")

const SUBMISSION: Submission = {
    attribution: "Zoë & <Ann>, 2026",
    contributor: CONTRIBUTOR,
    created: "2026-01-01T00:00:00.000Z",
    identifier: "gbif.org/species/1",
    license: "https://creativecommons.org/licenses/by/4.0/",
    newTaxonName: null,
    sponsor: null,
    status: "submitted",
}

describe("S3 writes", () => {
    const source = useSource()

    beforeEach(async () => {
        source.s3.objects.set(UPLOAD, { body: PNG, modified: new Date(), tags: {}, type: "image/png" })
        await source.client.submission(HASH).put(SUBMISSION)
    })

    it("round-trips submission fields through object tags", async () => {
        expect(await source.client.submission(HASH).get()).toEqual(SUBMISSION)
    })

    it("patches a submission, keeping other fields", async () => {
        await source.client.submission(HASH).patch({ sponsor: "Bo" } as Partial<Submission> as Submission)
        expect(await source.client.submission(HASH).get()).toEqual({ ...SUBMISSION, sponsor: "Bo" })
    })

    it("lists submissions, overall and by contributor", async () => {
        expect((await source.client.submissions.page()).items.map(({ Key }) => Key)).toEqual([HASH])
        expect((await source.client.contributor(CONTRIBUTOR).submissions.page()).items).toHaveLength(1)
        expect((await source.client.contributor(NEW).submissions.page()).items).toHaveLength(0)
    })

    it("moves a deleted submission to the trash with its fields", async () => {
        const submission = source.client.submission(HASH)
        await submission.delete()
        expect(await submission.exists()).toBe(false)
        await submission.restore()
        expect(await submission.get()).toEqual(SUBMISSION)
    })

    it("copies a submission file to source images", async () => {
        await source.client.copySubmissionToSourceImage(HASH, IMAGE)
        expect(await source.client.image(IMAGE).file.get()).toEqual({ data: PNG, type: "image/png" })
    })

    it("keeps the previous file when an image file is replaced", async () => {
        const { file } = source.client.image(IMAGE)
        await file.put({ data: PNG, type: "image/png" })
        await file.put({ data: Buffer.from("new"), type: "image/png" })
        expect((await file.get()).data.toString()).toBe("new")
        expect(source.s3.objects.get(`source-images.phylopic.org/trash/images/${IMAGE}/source`)?.body).toEqual(PNG)
    })

    it("sanitizes SVG files", async () => {
        const { file } = source.client.image(IMAGE)
        const svg = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><path d="M0 0h1"/></svg>`
        await file.put({ data: Buffer.from(svg), type: "image/svg+xml" })
        const { data } = await file.get()
        expect(data.toString()).toContain("<path")
        expect(data.toString()).not.toContain("script")
    })

    it("keeps the previous file if sanitizing would leave an SVG blank", async () => {
        const { file } = source.client.image(IMAGE)
        await file.put({ data: PNG, type: "image/png" })
        const svg = `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><svg><path d="M0 0h1"/></svg></foreignObject></svg>`
        await expect(file.put({ data: Buffer.from(svg), type: "image/svg+xml" })).rejects.toThrow("blank")
        expect((await file.get()).data).toEqual(PNG)
    })
})
