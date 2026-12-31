/** Describes the outline of every image that is not in the index yet. Stopping early keeps what has been done. */
import { fork } from "node:child_process"
import { cpus } from "node:os"
import { fileURLToPath } from "node:url"
import { connectAPI } from "./connectAPI.mts"
import { mapConcurrently } from "./mapConcurrently.mts"
import { describeImage, type IndexEntry, SilhouetteIndex } from "./SilhouetteIndex.mts"

const BATCH_SIZE = 40
const WORKER = "--worker"
const api = await connectAPI()

type Batch = Readonly<{ entries: readonly IndexEntry[]; error?: string }>

if (process.argv[2] !== WORKER) {
    const index = new SilhouetteIndex(api)
    const queue = [...(await index.getMissing())]
    const total = queue.length
    console.info(`Images to add: ${total}.`)
    let [added, failed] = [0, 0]
    // Processes, since threads would share one small pool for decoding pictures. More would only wait for the API.
    const count = Math.min(8, Math.max(1, cpus().length - 2), Math.ceil(total / BATCH_SIZE))
    await Promise.all(
        Array.from({ length: count }, async () => {
            const worker = fork(fileURLToPath(import.meta.url), [WORKER])
            for (let batch = queue.splice(0, BATCH_SIZE); batch.length; batch = queue.splice(0, BATCH_SIZE)) {
                const { entries, error } = await new Promise<Batch>((resolve, reject) => {
                    worker.once("message", message => resolve(message as Batch))
                    worker.once("error", reject)
                    worker.once("exit", () => reject(new Error("A worker stopped unexpectedly.")))
                    worker.send(batch)
                })
                for (const event of ["error", "exit", "message"]) {
                    worker.removeAllListeners(event)
                }
                await index.add(entries)
                added += entries.length
                if (error) {
                    failed += batch.length - entries.length
                    console.error(error)
                }
                console.info(`${added} of ${total}`)
            }
            worker.disconnect()
        }),
    )
    console.info(failed ? `Could not read ${failed}. Run this again to retry them.` : "Done.")
    process.exitCode = failed ? 1 : 0
} else {
    process.on("message", async (batch: readonly string[]) => {
        const entries: IndexEntry[] = []
        let error: string | undefined
        await mapConcurrently(batch, 4, async uuid => {
            try {
                entries.push(await describeImage(api, uuid))
            } catch (e) {
                error = e instanceof Error ? e.message : String(e)
            }
        })
        process.send!({ entries, error } satisfies Batch)
    })
}
