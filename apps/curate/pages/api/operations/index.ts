import { createHandler } from "~/http/createHandler"
import { getPage } from "~/http/parse"
import { OperationLog } from "~/operations/OperationLog"

const PAGE_SIZE = 50

/** Newest first. `target` finds operations on a record, including those that affected it indirectly. */
export default createHandler({
    GET: async ({ query }) => {
        const page = getPage(query) ?? 0
        const { target } = query
        const operations = (await new OperationLog().list()).filter(
            operation => typeof target !== "string" || JSON.stringify(operation).includes(JSON.stringify(target)),
        )
        const end = (page + 1) * PAGE_SIZE
        return {
            items: operations
                .slice(page * PAGE_SIZE, end)
                .map(({ changes, ...operation }) => ({ ...operation, changeCount: changes.length })),
            next: operations.length > end ? page + 1 : undefined,
        }
    },
})
