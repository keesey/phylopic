/** Runs the API against a disposable database and storage with sample data. Nothing here touches live data. */
import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"
import { startLocalPostgres } from "../../../packages/source-client/testing/localPostgres.mts"
import { startLocalS3 } from "../../../packages/source-client/testing/localS3.mts"

const [postgres, s3] = await Promise.all([startLocalPostgres(), startLocalS3()])
const logDir = await mkdtemp(join(tmpdir(), "phylopic-curation-log-"))
let exitCode = 1
try {
    const client = new pg.Client({
        database: "phylopic-source",
        host: postgres.host,
        // Default dates are stored without a time zone, and read as UTC.
        options: "-c timezone=UTC",
        port: postgres.port,
        user: postgres.superuser,
    })
    await client.connect()
    const contributor = randomUUID()
    await client.query("INSERT INTO contributor (uuid, name, email) VALUES ($1, 'Sample Contributor', $2)", [
        contributor,
        "contributor@example.com",
    ])
    let parent: string | null = null
    for (const text of ["Pan-Biota", "Animalia", "Chordata", "Mammalia"]) {
        const uuid: string = randomUUID()
        await client.query("INSERT INTO node (uuid, names, parent_uuid) VALUES ($1, $2, $3)", [
            uuid,
            JSON.stringify([[{ class: "scientific", text }]]),
            parent,
        ])
        parent = uuid
    }
    for (const shape of [
        '<ellipse cx="50" cy="50" rx="45" ry="30"/>',
        '<path d="M5 95 L50 5 L95 95 Z"/>',
        '<rect x="10" y="30" width="80" height="40" rx="15"/>',
    ]) {
        const uuid = randomUUID()
        await client.query(
            "INSERT INTO image (uuid, contributor_uuid, specific_uuid, license) VALUES ($1, $2, $3, 'https://creativecommons.org/publicdomain/zero/1.0/')",
            [uuid, contributor, parent],
        )
        s3.objects.set(`source-images.phylopic.org/images/${uuid}/source`, {
            body: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${shape}</svg>`),
            modified: new Date(),
            tags: {},
            type: "image/svg+xml",
        })
    }
    await client.end()
    s3.objects.set(`uploads.phylopic.org/files/${"a".repeat(64)}`, {
        body: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><ellipse cx="100" cy="50" rx="90" ry="40"/></svg>',
        ),
        modified: new Date(),
        tags: {
            contributor,
            created: new Date().toISOString(),
            identifier: `phylopic.org/nodes/${parent}`,
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
            status: "submitted",
        },
        type: "image/svg+xml",
    })
    const token = process.env.CURATE_API_TOKEN ?? "local"
    console.info(`Local curation API with sample data. Token: ${token}`)
    // Ctrl+C reaches the child too; wait for it to exit, then clean up below.
    process.on("SIGINT", () => undefined)
    const next = createRequire(import.meta.url).resolve("next/dist/bin/next")
    const child = spawn(process.execPath, [next, "dev", "-p", process.env.PORT ?? "3005", "-H", "127.0.0.1"], {
        cwd: fileURLToPath(new URL("..", import.meta.url)),
        env: {
            ...process.env,
            CURATE_API_TOKEN: token,
            CURATE_LOCAL: "1",
            CURATE_LOG_DIR: logDir,
            // Next.js would otherwise fill these from `.env.local`, which may hold live credentials.
            KV_REST_API_READ_ONLY_TOKEN: "",
            KV_REST_API_TOKEN: "",
            KV_REST_API_URL: "",
            PGHOST: postgres.host,
            PGPORT: String(postgres.port),
            PGUSER: postgres.user,
            SES_ACCESS_KEY_ID: "",
            SES_SECRET_ACCESS_KEY: "",
            S3_ACCESS_KEY_ID: "local",
            S3_ENDPOINT: s3.endpoint,
            S3_REGION: "us-west-2",
            S3_SECRET_ACCESS_KEY: "local",
            TZ: "UTC",
        },
        stdio: "inherit",
    })
    process.on("SIGTERM", () => child.kill("SIGTERM"))
    exitCode = await new Promise<number>((resolve, reject) => {
        child.once("error", reject)
        child.once("exit", code => resolve(code ?? 0))
    })
} finally {
    await Promise.all([postgres.stop(), s3.stop(), rm(logDir, { force: true, recursive: true })])
}
process.exit(exitCode)
