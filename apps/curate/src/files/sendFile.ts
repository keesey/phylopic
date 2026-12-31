import type { ImageFile, Readable } from "@phylopic/source-client"
import type { NextApiResponse } from "next"
import { HTTPError } from "~/http/HTTPError"

export const sendFile = async (res: NextApiResponse, file: Readable<ImageFile>) => {
    const { data, type } = await file.get().catch((e: unknown) => {
        // The source client refuses these, and says which type it is.
        if (e instanceof Error && e.message.startsWith("Invalid image media type")) {
            throw new HTTPError(422, `The file is not stored as an image. ${e.message}.`)
        }
        throw e
    })
    res.setHeader("content-type", type)
    res.status(200).send(data)
}
