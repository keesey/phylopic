import {
    type FaultDetector,
    type Hash,
    isHash,
    isUUIDv4,
    normalizeUUID,
    type UUID,
    ValidationError,
    ValidationFaultCollector,
} from "@phylopic/utils"
import { HTTPError } from "./HTTPError"

type Query = Readonly<Record<string, string | string[] | undefined>>

export const getUUID = ({ uuid }: Query): UUID => {
    if (!isUUIDv4(uuid)) {
        throw new HTTPError(404, "Not a valid UUID.")
    }
    return normalizeUUID(uuid)
}

export const getHash = ({ hash }: Query): Hash => {
    if (!isHash(hash)) {
        throw new HTTPError(404, "Not a valid submission hash.")
    }
    return hash
}

export const getPage = ({ page }: Query) => {
    if (page === undefined) {
        return undefined
    }
    if (typeof page !== "string" || !/^\d+$/.test(page)) {
        throw new HTTPError(400, "`page` must be a whole number, starting at 0.")
    }
    return parseInt(page, 10)
}

export const validate = <T>(value: unknown, detector: FaultDetector<T>, message: string): T => {
    const collector = new ValidationFaultCollector()
    if (!detector(value, collector)) {
        throw new ValidationError(collector.list(), message)
    }
    return value
}

export const requireUUID = (value: unknown, field: string): UUID => {
    if (!isUUIDv4(value)) {
        throw new HTTPError(400, `\`${field}\` must be a UUID.`)
    }
    return normalizeUUID(value)
}

export const requireArray = (value: unknown, field: string): readonly unknown[] => {
    if (value === undefined) {
        return []
    }
    if (!Array.isArray(value)) {
        throw new HTTPError(400, `\`${field}\` must be a list.`)
    }
    return value
}

/** Rejects unknown fields, so that a misspelled one is not silently ignored. */
export const parseFields = <K extends string>(
    value: unknown,
    allowed: readonly K[],
): Readonly<Partial<Record<K, unknown>>> => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HTTPError(400, "Expected a JSON object.")
    }
    const unknownFields = Object.keys(value).filter(key => !(allowed as readonly string[]).includes(key))
    if (unknownFields.length) {
        throw new HTTPError(400, `Unknown fields: ${unknownFields.join(", ")}. Allowed: ${allowed.join(", ")}.`)
    }
    return value as Partial<Record<K, unknown>>
}

/** Matches column widths in the source database. */
export const checkLength = (value: unknown, field: string, max: number) => {
    if (typeof value === "string" && value.length > max) {
        throw new HTTPError(400, `\`${field}\` must be at most ${max} characters.`)
    }
}
