import { type ImageMediaType, isImageMediaType, isVectorMediaType } from "@phylopic/utils"
import { isBlankedBySanitization, sanitizeSVG } from "@phylopic/utils/svg"
import { HTTPError } from "~/http/HTTPError"

const SIGNATURES: Readonly<Record<string, readonly string[]>> = {
    "image/bmp": ["424d"],
    "image/gif": ["474946383761", "474946383961"],
    "image/jpeg": ["ffd8ff"],
    "image/png": ["89504e470d0a1a0a"],
}

/** Catches a mislabeled file here, instead of partway through publishing. */
export const checkImageFile = (data: unknown, type: unknown): Readonly<{ data: Buffer; type: ImageMediaType }> => {
    if (!isImageMediaType(type)) {
        throw new HTTPError(415, "`type` must be the media type of a supported image format.")
    }
    if (typeof data !== "string" || !data) {
        throw new HTTPError(400, "`data` must be the file's contents, encoded as base64.")
    }
    const buffer = Buffer.from(data, "base64")
    const hex = buffer.subarray(0, 8).toString("hex")
    const valid = isVectorMediaType(type)
        ? /<svg[\s>]/.test(buffer.toString("utf8"))
        : (SIGNATURES[type]?.some(signature => hex.startsWith(signature)) ?? true)
    if (!valid) {
        throw new HTTPError(400, `The file is not ${type}.`)
    }
    // Files are sanitized when stored, which would be too late to say so.
    if (isVectorMediaType(type) && isBlankedBySanitization(buffer, sanitizeSVG(buffer))) {
        throw new HTTPError(400, "The file uses unsafe SVG features, and would be blank without them.")
    }
    return { data: buffer, type }
}
