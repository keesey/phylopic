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

export const hasName = (names: readonly Nomen[], name: Nomen) => {
    const text = stringifyNomen(name).toLowerCase()
    return names.some(other => stringifyNomen(other).toLowerCase() === text)
}
