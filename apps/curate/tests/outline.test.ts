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

    it("reports different markings inside matching outlines", async () => {
        const patterned = svg(`${SHAPE}/><circle cx="90" cy="38" r="6" fill="#fff"/>`)
        const result = await match(ORIGINAL, patterned)
        expect(result.percent).toBe(100)
        expect(result.interiorDifference).toBeGreaterThan(1)
        expect((await match(patterned, patterned)).interiorDifference).toBe(0)
    })

    it("tells different shapes apart", async () => {
        expect((await match(ORIGINAL, svg('<ellipse cx="100" cy="50" rx="90" ry="30"/>'))).percent).toBeLessThan(90)
    })

    it("sees past a white page that is drawn behind the shape", async () => {
        const page = '<rect x="5" y="5" width="190" height="92" fill="#fff"/>'
        expect((await match(ORIGINAL, svg(`${page}${SHAPE}/>`))).percent).toBeGreaterThanOrEqual(99)
    })

    it("keeps the details of a small drawing on a large canvas", async () => {
        const shrink = (content: string) => svg(`<g transform="translate(120 40) scale(0.1)">${content}</g>`)
        const original = shrink(`${SHAPE}/>`)
        expect((await match(ORIGINAL, original)).percent).toBeGreaterThanOrEqual(99)
        // The difference is a notch less than a pixel wide before enlargement.
        const notched = shrink(`${SHAPE}/><path d="M60 24 L66 52 L74 22 Z" fill="#fff"/>`)
        expect((await match(original, notched)).percent).toBeLessThan(99)
    })

    it("has no outline for a blank image", async () => {
        expect(await trace({ data: svg(""), type: "image/svg+xml" })).toBeNull()
    })
})
