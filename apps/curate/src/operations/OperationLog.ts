import { appendFile, mkdir, readdir, readFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import type { Change } from "~/records/records"

export type OperationEntry = Readonly<{
    changes: readonly Change[]
    curator: string
    id: string
    operation: string
    reason: string
    /** Anything else worth keeping, such as the text of an email. */
    result: unknown
    sources: readonly string[]
    target: string
    time: string
    undoable: boolean
}>

export type LoggedOperation = OperationEntry &
    Readonly<{
        /**
         * `prepared` without a later status means that the process stopped partway, and that the records should be
         * checked against `changes`.
         */
        status: "committed" | "failed" | "prepared"
        warnings?: readonly string[]
    }>

type Outcome = Readonly<{ id: string; status: "committed" | "failed"; warnings?: readonly string[] }>

/**
 * Append-only files, one per day, with a JSON object on each line. An entry is written before its operation takes
 * effect, and its outcome afterward, so that no change can go unrecorded.
 */
export class OperationLog {
    constructor(private readonly dir = resolve(process.env.CURATE_LOG_DIR || ".curation-log")) {}
    async prepare(entry: OperationEntry) {
        await this.append({ ...entry, status: "prepared" })
    }
    async resolve(outcome: Outcome) {
        await this.append(outcome)
    }
    /** Newest first. */
    async list(): Promise<readonly LoggedOperation[]> {
        const files = await readdir(this.dir).catch((e: NodeJS.ErrnoException) => {
            if (e.code === "ENOENT") {
                return []
            }
            throw e
        })
        const operations = new Map<string, LoggedOperation>()
        for (const file of files.filter(name => name.endsWith(".jsonl")).sort()) {
            for (const line of (await readFile(join(this.dir, file), "utf8")).split("\n")) {
                if (line) {
                    const value = JSON.parse(line) as LoggedOperation | Outcome
                    operations.set(value.id, { ...operations.get(value.id), ...value } as LoggedOperation)
                }
            }
        }
        return [...operations.values()].reverse()
    }
    async get(id: string) {
        return (await this.list()).find(operation => operation.id === id) ?? null
    }
    private async append(value: object) {
        await mkdir(this.dir, { recursive: true })
        await appendFile(join(this.dir, `${new Date().toISOString().slice(0, 10)}.jsonl`), JSON.stringify(value) + "\n")
    }
}
