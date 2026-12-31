import type { ImageFile, Readable } from "@phylopic/source-client"
import type { NextApiResponse } from "next"

export const sendFile = async (res: NextApiResponse, file: Readable<ImageFile>) => {
    const { data, type } = await file.get()
    res.setHeader("content-type", type)
    res.status(200).send(data)
}
