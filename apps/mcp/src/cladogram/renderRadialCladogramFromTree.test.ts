import { describe, expect, it } from "vitest"
import { RADIAL_CLADE_KEY_TIP_THRESHOLD } from "@phylopic/diagrams"
import { radialCladeKeyModeForTipCount } from "./renderRadialCladogramFromTree.js"

describe("radialCladeKeyModeForTipCount", () => {
    it("uses clade key when tip count exceeds threshold and tips are not forced", () => {
        expect(radialCladeKeyModeForTipCount(RADIAL_CLADE_KEY_TIP_THRESHOLD + 1)).toBe(true)
        expect(radialCladeKeyModeForTipCount(RADIAL_CLADE_KEY_TIP_THRESHOLD)).toBe(false)
        expect(radialCladeKeyModeForTipCount(500)).toBe(true)
    })

    it("uses labeled-tip resolve when forceTipLabels is set", () => {
        expect(radialCladeKeyModeForTipCount(500, true)).toBe(false)
    })
})
