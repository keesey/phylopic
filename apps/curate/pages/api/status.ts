import { handleAPIError } from "@phylopic/source-client"
import type { NextApiHandler } from "next"
import SourceClient from "~/source/SourceClient"

type Status = Readonly<{ mode: SourceClient["mode"]; nodes: number; submissions: number }>

/** Confirms that the database and storage are reachable, and whether they are live or local. */
const index: NextApiHandler<Status> = async (req, res) => {
    let client: SourceClient | undefined
    try {
        if (req.method !== "GET") {
            res.setHeader("allow", "GET")
            throw 405
        }
        client = new SourceClient()
        const [nodes, submissions] = await Promise.all([client.nodes.totalItems(), client.submissions.totalItems()])
        res.json({ mode: client.mode, nodes, submissions })
    } catch (e) {
        handleAPIError(res, e)
    } finally {
        await client?.destroy()
    }
    res.end()
}

export default index
