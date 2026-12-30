import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)

const HOST = "127.0.0.1"
const SUPERUSER = "postgres"
const SQL_DIR = fileURLToPath(new URL("../../../sql", import.meta.url))

export type LocalPostgres = Readonly<{
    host: string
    port: number
    /** The role the editorial apps use, with the grants from `sql/roles.sql`. */
    user: string
    /** For fixtures and cleanup only: bypasses grants. */
    superuser: string
    stop: () => Promise<void>
}>

/** The directory must hold the server itself (`postgres`), not only client tools such as Homebrew's `libpq`. */
const findBinDir = () => {
    const candidates = [
        process.env.PG_BIN_DIR,
        ...(process.env.PATH ?? "").split(delimiter),
        ...["18", "17", "16", "15"].flatMap(version => [
            `/Library/PostgreSQL/${version}/bin`,
            `/opt/homebrew/opt/postgresql@${version}/bin`,
            `/usr/local/opt/postgresql@${version}/bin`,
            `/usr/lib/postgresql/${version}/bin`,
        ]),
    ]
    const found = candidates.find(dir => dir && existsSync(join(dir, "postgres")) && existsSync(join(dir, "initdb")))
    if (!found) {
        throw new Error("PostgreSQL server binaries not found. Install PostgreSQL, or set PG_BIN_DIR.")
    }
    return found
}

const getFreePort = () =>
    new Promise<number>((resolvePort, reject) => {
        const server = createServer()
        server.once("error", reject)
        server.listen(0, HOST, () => {
            const address = server.address()
            server.close(() =>
                address && typeof address === "object" ? resolvePort(address.port) : reject(new Error("No port.")),
            )
        })
    })

/** Starts a disposable cluster on a free local port, using the schema and roles in `sql/`. */
export const startLocalPostgres = async (): Promise<LocalPostgres> => {
    const bin = findBinDir()
    const dir = await mkdtemp(join(tmpdir(), "phylopic-pg-"))
    const data = join(dir, "data")
    // Inherited PG* variables could otherwise point these commands at a real database.
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith("PG")),
    ) as NodeJS.ProcessEnv
    const port = await getFreePort()
    const psql = (database: string, ...args: string[]) =>
        run(
            join(bin, "psql"),
            [
                "-X",
                "-q",
                "-v",
                "ON_ERROR_STOP=1",
                "-h",
                HOST,
                "-p",
                String(port),
                "-U",
                SUPERUSER,
                "-d",
                database,
            ].concat(args),
            { env },
        )
    const stop = async () => {
        await run(join(bin, "pg_ctl"), ["-D", data, "-m", "immediate", "-w", "stop"], { env }).catch(() => undefined)
        await rm(dir, { force: true, recursive: true })
    }
    try {
        await run(join(bin, "initdb"), ["-D", data, "-U", SUPERUSER, "-A", "trust", "-E", "UTF8", "--no-sync"], { env })
        await run(
            join(bin, "pg_ctl"),
            [
                "-D",
                data,
                "-l",
                join(dir, "log"),
                "-o",
                `-h ${HOST} -p ${port} -c unix_socket_directories= -c fsync=off`,
                "-w",
                "start",
            ],
            { env },
        )
        await psql("postgres", "-c", "CREATE ROLE master")
        for (const database of ["phylopic-entities", "phylopic-source"]) {
            await psql("postgres", "-c", `CREATE DATABASE "${database}" OWNER master`)
            // The schema files create the database but do not connect to it, so run only what follows.
            const sql = await readFile(join(SQL_DIR, `${database}.sql`), "utf8")
            const schemaFile = join(dir, `${database}.sql`)
            await writeFile(schemaFile, sql.replace(/^CREATE DATABASE[^;]*;/m, ""))
            await psql(database, "-f", schemaFile)
        }
        await psql("postgres", "-f", join(SQL_DIR, "roles.sql"))
    } catch (e) {
        await stop()
        throw e
    }
    return { host: HOST, port, stop, superuser: SUPERUSER, user: "phylopic_source" }
}
