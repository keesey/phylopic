import { describe, expect, it } from "vitest"
import {
    containsRemovableThreats,
    hasLeadingSvgCorruption,
    isBlankedBySanitization,
    isLikelySVG,
    sanitizeSVGString,
    svgNeedsSanitization,
} from "./sanitizeSVG"

describe("sanitizeSVGString", () => {
    it("removes script elements", () => {
        const dirty = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle r="1"/></svg>'
        const clean = sanitizeSVGString(dirty)
        expect(clean).not.toContain("<script")
        expect(clean).toContain("<circle")
    })
    it("detects when DOMPurify would remove threats", () => {
        const dirty = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        expect(svgNeedsSanitization(dirty)).toBe(true)
    })
    it("ignores cosmetic-only normalization", () => {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'
        expect(containsRemovableThreats(svg)).toBe(false)
        expect(svgNeedsSanitization(svg)).toBe(false)
    })
    it("flags exporter metadata scripts for migration", () => {
        const svg =
            '<svg xmlns="http://www.w3.org/2000/svg"><script type="application/json">{}</script><path d="M0 0"/></svg>'
        expect(svgNeedsSanitization(svg)).toBe(true)
    })
    it("removes Adobe Illustrator PGF metadata and dangling encoded text", () => {
        const dirty =
            '<svg xmlns="http://www.w3.org/2000/svg"><switch></switch>\n\t\t\t\n\t\t\t\teJztfXlfGz3S4H4BfwcTAoGATUstqdVAABvb3DfhCCFgbGMcfOEjzzB/7GffqpLU3eZKZubdd5/d\n5Te/yZNWl6SqUt2qdibG9o8yuWrnppbxs146NTGx2quVB53efJpG0xvN5rA/6OHQ1OF0mrGsB0C5\n\t\t\t\n\t\t\n\t</svg>'
        const clean = sanitizeSVGString(dirty)
        expect(clean).not.toContain("eJztfXlf")
        expect(svgNeedsSanitization(dirty)).toBe(true)
    })
    it("removes i:pgf blocks before purification", () => {
        const dirty =
            '<svg xmlns="http://www.w3.org/2000/svg"><i:pgf id="adobe_illustrator_pgf">eJztfXlfGz3S4H4BfwcTAoGATUstqdVAABvb3DfhCCFgbGMcfOEjzzB/7GffqpLU3eZKZubdd5/d</i:pgf></svg>'
        const clean = sanitizeSVGString(dirty)
        expect(clean).not.toContain("eJztfXlf")
        expect(clean).not.toContain("i:pgf")
    })
    it("removes leading CDATA fragments from broken Illustrator exports", () => {
        const dirty =
            ']&gt;\n<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0"/></svg>'
        expect(hasLeadingSvgCorruption(dirty)).toBe(true)
        expect(svgNeedsSanitization(dirty)).toBe(true)
        const clean = sanitizeSVGString(dirty)
        expect(clean.startsWith("<svg")).toBe(true)
        expect(clean).not.toContain("]&gt;")
        expect(clean).toContain('<path d="M0 0"')
    })
    it.each(["href", "xlink:href"])("keeps shapes drawn by reference within the file (%s)", name => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><path id="a" d="M0 0h9v9z"/></defs><use ${name}="#a" x="1"/></svg>`
        const clean = sanitizeSVGString(svg)
        expect(clean).toContain(`<use ${name}="#a" x="1"`)
        expect(clean).toContain('<path id="a"')
    })
    it.each([
        "https://example.com/a.svg#a",
        "//example.com/a.svg#a",
        "a.svg#a",
        " https://example.com/a.svg#a",
        "data:image/svg+xml;base64,PHN2Zy8+#a",
        "javascript:alert(1)",
    ])("removes references to anything outside the file (%s)", target => {
        for (const name of ["href", "xlink:href"]) {
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use ${name}="${target}"/></svg>`
            expect(sanitizeSVGString(svg)).not.toContain("href=")
        }
    })
    it("removes animations and handlers that could change or misuse a reference", () => {
        const svg =
            '<svg xmlns="http://www.w3.org/2000/svg"><path id="a" d="M0 0"/><use href="#a" onload="alert(1)"><set attributeName="href" to="https://example.com/a.svg#a"/><animate attributeName="href" values="https://example.com/a.svg#a"/></use></svg>'
        const clean = sanitizeSVGString(svg)
        expect(clean).toContain('<use href="#a"')
        expect(clean).not.toMatch(/example|onload|<set|<animate/)
    })
})

describe("isBlankedBySanitization", () => {
    it("detects when nothing drawn is left", () => {
        const empty = '<svg xmlns="http://www.w3.org/2000/svg"><defs></defs></svg>'
        const drawn = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'
        expect(isBlankedBySanitization(drawn, empty)).toBe(true)
        expect(isBlankedBySanitization(Buffer.from(drawn), Buffer.from(drawn))).toBe(false)
        expect(isBlankedBySanitization(empty, empty)).toBe(false)
        const external = '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://example.com/a.svg#a"/></svg>'
        expect(isBlankedBySanitization(external, sanitizeSVGString(external))).toBe(true)
    })
})

describe("isLikelySVG", () => {
    it("detects svg by content type", () => {
        expect(isLikelySVG(Buffer.from("not svg"), "image/svg+xml")).toBe(true)
    })
    it("detects svg by content", () => {
        expect(isLikelySVG(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe(true)
        expect(
            isLikelySVG(
                Buffer.from(
                    ']&gt;\n<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
                ),
            ),
        ).toBe(true)
        expect(isLikelySVG(Buffer.from("not svg"))).toBe(false)
    })
})
