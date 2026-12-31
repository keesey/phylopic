import DOMPurify from "isomorphic-dompurify"
import {
    containsRemovableThreats,
    hasLeadingSvgCorruption,
    removeKnownMetadataBlocks,
    stripDanglingMetadataText,
    stripLeadingSvgCorruption,
} from "./sanitizeSVGLite"

const PURIFY_CONFIG = {
    // Many programs draw shapes with `<use>`. Without it, the image may be blank. (See the hook below.)
    ADD_TAGS: ["use"],
    USE_PROFILES: { svg: true, svgFilters: true },
}

/** Declared here because not every project that uses this has types for the DOM. */
type ElementLike = Readonly<{
    getAttribute: (name: string) => string | null
    nodeName: string
    removeAttribute: (name: string) => void
}>

/** DOMPurify forbids `<use>` because it can load other files. Within the same file, it is harmless. */
DOMPurify.addHook("afterSanitizeAttributes", node => {
    const element = node as unknown as ElementLike
    if (element.nodeName.toLowerCase() === "use") {
        for (const name of ["href", "xlink:href"]) {
            if (!(element.getAttribute(name) ?? "#").trim().startsWith("#")) {
                element.removeAttribute(name)
            }
        }
    }
})

/** A `<use>` without a reference draws nothing. */
const DRAWING_PATTERN = /<(?:circle|ellipse|image|line|path|polygon|polyline|rect|text)[\s/>]|<use\s[^>]*href=/i

const DANGLING_METADATA_TEXT_PATTERN = />[\t\n\r ]*(?:[A-Za-z0-9+/=][A-Za-z0-9+/=\t\n\r ]{79,})[\t\n\r ]*</

const containsSanitizableCruft = (svg: string): boolean =>
    containsRemovableThreats(svg) ||
    hasLeadingSvgCorruption(svg) ||
    /<i:pgf[\s/>]/i.test(svg) ||
    DANGLING_METADATA_TEXT_PATTERN.test(svg)

export { containsRemovableThreats, hasLeadingSvgCorruption, isLikelySVG } from "./sanitizeSVGLite"
export const sanitizeSVGString = (svg: string): string => {
    const prepared = stripLeadingSvgCorruption(removeKnownMetadataBlocks(svg))
    const purified = DOMPurify.sanitize(prepared, PURIFY_CONFIG)
    return stripDanglingMetadataText(purified)
}

export const sanitizeSVG = (input: Buffer | string): Buffer => {
    const svg = typeof input === "string" ? input : input.toString("utf8")
    return Buffer.from(sanitizeSVGString(svg), "utf8")
}

/** True when sanitizing removes everything that the file draws, leaving a blank image. */
export const isBlankedBySanitization = (original: Buffer | string, sanitized: Buffer | string): boolean =>
    DRAWING_PATTERN.test(original.toString()) && !DRAWING_PATTERN.test(sanitized.toString())

/** True when the file contains sanitizable cruft and cleaning would change it. Ignores cosmetic-only normalization. */
export const svgNeedsSanitization = (input: Buffer | string): boolean => {
    const original = typeof input === "string" ? input : input.toString("utf8")
    if (!containsSanitizableCruft(original)) {
        return false
    }
    return sanitizeSVGString(original) !== original
}
