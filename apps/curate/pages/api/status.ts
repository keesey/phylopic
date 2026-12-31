import { createHandler } from "~/http/createHandler"

/** Confirms that the database and storage are reachable, and whether they are live or local. */
export default createHandler({
    GET: async ({ client }) => ({
        mode: client.mode,
        nodes: await client.nodes.totalItems(),
        submissions: await client.submissions.totalItems(),
    }),
})
