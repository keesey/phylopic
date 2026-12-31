import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { findGeneratorMarks } from "../mcp/findGeneratorMarks.mts"
import { render } from "../mcp/render.mts"

const image = () => sharp({ create: { background: "#000", channels: 3, height: 64, width: 64 } })
const SIGNATURE = `Signature: ${"aB3+/".repeat(20)}`

describe("findGeneratorMarks", () => {
    it("finds nothing in an ordinary file", async () => {
        expect(findGeneratorMarks(await image().png().toBuffer())).toEqual([])
        const signed = await image()
            .withExif({ IFD0: { Artist: "Jane Doe", ImageDescription: "Signature: Jane Doe" } })
            .jpeg()
            .toBuffer()
        expect(findGeneratorMarks(signed)).toEqual([])
    })
    it.each([
        ["Grok", SIGNATURE],
        ["trainedAlgorithmicMedia", "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"],
        ["Stable Diffusion", "a frog Steps: 20, Sampler: Euler a"],
        ["Midjourney", "Midjourney"],
    ])("finds the mark of %s", (name, text) => {
        const marks = findGeneratorMarks(Buffer.from(text))
        expect(marks).toHaveLength(1)
        expect(marks[0]).toContain(name)
    })
    it("finds content credentials without quoting binary data", () => {
        expect(findGeneratorMarks(Buffer.from("\0\0jumb\0\0jumdc2pa\0"))).toEqual([
            "content credentials (C2PA), which may say whether AI was used",
        ])
    })
    it("finds marks in compressed text", () => {
        expect(findGeneratorMarks(Buffer.from(""), ["Software: NovelAI"])).toHaveLength(1)
    })
})

describe("render", () => {
    it("notes the marks", async () => {
        const data = await image()
            .withExif({ IFD0: { ImageDescription: SIGNATURE } })
            .jpeg()
            .toBuffer()
        const { notes } = await render({ data, type: "image/jpeg" }, 128)
        expect(notes).toContainEqual(expect.stringContaining("AI-generated"))
    })
})
