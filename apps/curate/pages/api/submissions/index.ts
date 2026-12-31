import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { readRecord } from "~/records/records"

const BATCH_SIZE = 32

/** `page` is the `next` value of the previous page. */
export default createHandler({
    GET: async ({ client, query: { page, status } }) => {
        if (Array.isArray(page) || Array.isArray(status)) {
            throw new HTTPError(400, "Repeated parameter.")
        }
        const { items, next } = await client.submissions.page(page)
        const submissions = []
        for (let i = 0; i < items.length; i += BATCH_SIZE) {
            submissions.push(
                ...(await Promise.all(
                    items.slice(i, i + BATCH_SIZE).map(async ({ Key: hash }) => {
                        const submission = await readRecord(client, { hash, type: "submission" })
                        return submission ? { ...submission, hash } : null
                    }),
                )),
            )
        }
        return {
            items: submissions.filter(submission => submission && (!status || submission.status === status)),
            next,
        }
    },
})
