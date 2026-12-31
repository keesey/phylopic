import { appendFile, mkdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { APIError, type CurationAPI, path } from "./CurationAPI.mts"
import { mapConcurrently } from "./mapConcurrently.mts"
import { describeOutline, getDescriptionDistance, type OutlineDescription, trace } from "./outline.mts"

type List<T> = Readonly<{ items: readonly T[]; next?: number }>
type Operation = Readonly<{ operation: string; status: string; target: string; time: string }>

export type IndexEntry = Readonly<{
    /** `null` if the file is missing, blank, or not a readable image. */
    description: OutlineDescription | null
    /** When the file was read, to tell whether it has been replaced since. */
    time: string
    uuid: string
}>

const DEFAULT_DIRECTORY = fileURLToPath(new URL("../.silhouette-index", import.meta.url))
/** Change this whenever `trace` or `describeOutline` changes, so that old descriptions are not used. */
const VERSION = 1

export const describeImage = async (api: CurationAPI, uuid: string): Promise<IndexEntry> => {
    const time = new Date().toISOString()
    let file
    try {
        file = await api.file(path("images", uuid, "file"))
    } catch (e) {
        if (e instanceof APIError && (e.status === 404 || e.status === 422)) {
            return { description: null, time, uuid }
        }
        throw e
    }
    const outline = await trace(file).catch(() => null)
    return { description: outline && describeOutline(outline), time, uuid }
}

/**
 * Short descriptions of the outline of every image, kept on this machine, for finding the few that are worth comparing
 * exactly. Reading all of the files takes minutes, so `yarn index-silhouettes` does that once, and later changes are
 * added as needed.
 */
export class SilhouetteIndex {
    private readonly api: CurationAPI
    private readonly directory: string
    private readonly entries = new Map<string, IndexEntry>()
    private file?: string
    constructor(api: CurationAPI, directory = DEFAULT_DIRECTORY) {
        this.api = api
        this.directory = directory
    }
    async add(entries: readonly IndexEntry[]) {
        const file = await this.load()
        await mkdir(this.directory, { recursive: true })
        await appendFile(file, entries.map(entry => JSON.stringify(entry) + "\n").join(""))
        entries.forEach(entry => this.entries.set(entry.uuid, entry))
    }
    /** Every image, whether or not it is in the index yet. */
    private async getUUIDs() {
        return (await this.api.json<List<string>>("images/uuids")).items
    }
    /** Images that are not in the index, or whose files have been replaced since they were added. */
    async getMissing(): Promise<readonly string[]> {
        await this.load()
        const [uuids, replaced] = await Promise.all([this.getUUIDs(), this.getReplacementTimes()])
        return uuids.filter(uuid => {
            const entry = this.entries.get(uuid)
            return !entry || entry.time <= (replaced.get(uuid) ?? "")
        })
    }
    /** Adds missing images until out of time. Returns how many are still missing. */
    async update(milliseconds: number) {
        const deadline = Date.now() + milliseconds
        const missing = await this.getMissing()
        const entries = await mapConcurrently(
            missing,
            8,
            uuid => describeImage(this.api, uuid).catch(() => undefined),
            () => Date.now() > deadline,
        )
        const added = entries.flatMap(entry => entry ?? [])
        if (added.length) {
            await this.add(added)
        }
        return missing.length - added.length
    }
    /** Existing images with the most similar descriptions, closest first, and how many were considered. */
    async search(description: OutlineDescription, count: number, exclude?: string) {
        await this.load()
        const uuids = await this.getUUIDs()
        const candidates = uuids.flatMap(uuid => {
            const other = this.entries.get(uuid)?.description
            return other && uuid !== exclude ? [{ distance: getDescriptionDistance(description, other), uuid }] : []
        })
        return {
            considered: candidates.length,
            unreadable: uuids.filter(uuid => this.entries.get(uuid)?.description === null).length,
            uuids: candidates
                .sort((a, b) => a.distance - b.distance)
                .slice(0, count)
                .map(({ uuid }) => uuid),
        }
    }
    private async getReplacementTimes() {
        const times = new Map<string, string>()
        for (let page: number | undefined = 0; page !== undefined;) {
            const { items, next }: List<Operation> = await this.api.json("operations", { page })
            for (const { operation, status, target, time } of items) {
                if (operation === "replace-image-file" && status !== "failed" && time > (times.get(target) ?? "")) {
                    times.set(target, time)
                }
            }
            page = next
        }
        return times
    }
    /** Sample data must not be mixed with live data. */
    private async load() {
        if (!this.file) {
            const { mode } = await this.api.json<Readonly<{ mode: string }>>("status")
            const file = join(this.directory, `${mode}-${VERSION}.jsonl`)
            const contents = await readFile(file, "utf8").catch((e: NodeJS.ErrnoException) => {
                if (e.code === "ENOENT") {
                    return ""
                }
                throw e
            })
            for (const line of contents.split("\n")) {
                try {
                    const entry = JSON.parse(line) as IndexEntry
                    this.entries.set(entry.uuid, entry)
                } catch {
                    // A line may be incomplete if the process was stopped. That image will be added again.
                }
            }
            this.file = file
        }
        return this.file
    }
}
