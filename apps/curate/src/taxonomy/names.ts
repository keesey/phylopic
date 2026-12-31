import { isNomen, type Nomen, normalizeNomina, stringifyNomen } from "@phylopic/utils"
import { parseNomen } from "parse-nomen"
import { HTTPError } from "~/http/HTTPError"
import { requireArray, validate } from "~/http/parse"

/** Accepts plain text or parsed names. The first one is canonical. */
export const parseNames = (value: unknown, field = "names"): readonly Nomen[] => {
    const names = requireArray(value, field)
        .map(name => (typeof name === "string" ? parseNomen(name.trim()) : name))
        .map(name => validate(name, isNomen, `Invalid name in \`${field}\`.`))
        .filter(name => name.length > 0)
    if (!names.length) {
        throw new HTTPError(400, `\`${field}\` must include at least one name.`)
    }
    return normalizeNomina(names)
}

/**
 * A genus (and perhaps a subgenus), a specific epithet, and an infraspecific one, perhaps after its rank.
 * Lowercase words that begin an author's name, or end a virus's, are not epithets.
 */
const TRINOMIAL =
    /^[×x]?\s*\p{Lu}[\p{Ll}-]+\s+(?:\(\p{Lu}[\p{Ll}-]+\)\s+)?(?:[×x]\s*)?[\p{Ll}-]+\s+(?:(?:subspecies|subsp|ssp|variety|var|subvar|forma|form|f|subf|morph|ab)\.?\s+)?(?!(?:auct|da|de|del|den|der|des|di|du|et|ex|la|le|nec|non|sensu|ter|van|virus|von|zu|zur)(?![\p{L}-]))[\p{Ll}-]{2,}(?![\p{L}.])/u

/** Whether a name has the form of a subspecies, variety, or form. */
export const isTrinomial = (name: string) => TRINOMIAL.test(name.trim())

export const hasName = (names: readonly Nomen[], name: Nomen) => {
    const text = stringifyNomen(name).toLowerCase()
    return names.some(other => stringifyNomen(other).toLowerCase() === text)
}
