import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { matchOutlines, trace } from "../mcp/outline.mts"

const SHAPE = '<path d="M20 90 L40 30 L90 20 L170 40 L150 60 L100 55 L110 95 L95 95 L80 60 L50 70 L35 95 Z"'
const svg = (content: string) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">${content}</svg>`)
const ORIGINAL = svg(`${SHAPE}/>`)

const match = async (a: Buffer, b: Buffer, type = "image/svg+xml") =>
    matchOutlines((await trace({ data: a, type: "image/svg+xml" }))!, (await trace({ data: b, type }))!)

describe("matchOutlines", () => {
    it("recognizes a copy that was mirrored, rotated, resized, moved, and saved in another format", async () => {
        const mirrored = await sharp(ORIGINAL, { density: 200 })
            .flatten({ background: "#fff" })
            .extend({ background: "#fff", left: 60, top: 25 })
            .flop()
            .png()
            .toBuffer()
        const copy = await sharp(mirrored).rotate(37, { background: "#fff" }).jpeg({ quality: 70 }).toBuffer()
        const result = await match(ORIGINAL, copy, "image/jpeg")
        expect(result.mirrored).toBe(true)
        expect(result.percent).toBeGreaterThanOrEqual(99)
    })

    it("ignores color, and white on a transparent background", async () => {
        expect((await match(ORIGINAL, svg(`${SHAPE} fill="#fff"/>`))).percent).toBe(100)
    })

    it("ignores internal lines", async () => {
        const lined = svg(`${SHAPE}/><path d="M50 45 L90 40" stroke="#fff" stroke-width="2"/>`)
        const flat = await sharp(lined).flatten({ background: "#fff" }).png().toBuffer()
        expect((await match(ORIGINAL, flat, "image/png")).percent).toBeGreaterThanOrEqual(99)
    })

    it("tells different shapes apart", async () => {
        expect((await match(ORIGINAL, svg('<ellipse cx="100" cy="50" rx="90" ry="30"/>'))).percent).toBeLessThan(90)
    })

    it("has no outline for a blank image", async () => {
        expect(await trace({ data: svg(""), type: "image/svg+xml" })).toBeNull()
    })
})
