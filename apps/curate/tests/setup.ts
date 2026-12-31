import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"
import { afterAll, beforeAll, beforeEach } from "vitest"
import { type LocalPostgres, startLocalPostgres } from "../../../packages/source-client/testing/localPostgres.mts"
import { type LocalS3, startLocalS3 } from "../../../packages/source-client/testing/localS3.mts"

export const CONTRIBUTOR = "11111111-1111-4111-8111-111111111111"
export const ROOT = "22222222-2222-4222-8222-222222222222"
export const ANIMALIA = "33333333-3333-4333-8333-333333333333"
export const CHORDATA = "44444444-4444-4444-8444-444444444444"
export const METAZOA = "55555555-5555-4555-8555-555555555555"
export const IMAGE = "66666666-6666-4666-8666-666666666666"
export const HASH = "a".repeat(64)
export const UPLOAD = `uploads.phylopic.org/files/${HASH}`
export const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/"
export const REASON = { reason: "Test." }

type Call = Readonly<{ body?: unknown; method?: string; query?: NextApiRequest["query"] }>

/** Calls a route without a server. The middleware is tested separately. */
export const call = async (route: string, { body, method = "GET", query = {} }: Call = {}) => {
    // Imported late, because the source client reads its configuration when loaded.
    const path = fileURLToPath(new URL(`../pages/api/${route}.ts`, import.meta.url))
    const { default: handler } = (await import(/* @vite-ignore */ path)) as { default: NextApiHandler }
    let status = 200
    let result: any
    const headers: Record<string, unknown> = {}
    const res = {
        json: (value: unknown) => {
            result = JSON.parse(JSON.stringify(value))
        },
        send: (value: unknown) => {
            result = value
        },
        setHeader: (key: string, value: unknown) => {
            headers[key] = value
        },
        status: (value: number) => {
            status = value
            return res
        },
    }
    await handler({ body, method, query } as NextApiRequest, res as unknown as NextApiResponse)
    return { body: result, headers, status }
}

export const read = async (type: "contributors" | "images" | "nodes", uuid: string) =>
    (await call(`${type}/[uuid]/index`, { query: { uuid } })).body as { data: any; fingerprint: string }

export const useAPI = () => {
    let postgres: LocalPostgres
    let s3: LocalS3
    let admin: pg.Client
    let logDir: string
    beforeAll(async () => {
        ;[postgres, s3, logDir] = await Promise.all([
            startLocalPostgres(),
            startLocalS3(),
            mkdtemp(join(tmpdir(), "phylopic-curation-log-")),
        ])
        Object.assign(process.env, {
            CURATE_LOCAL: "1",
            CURATE_LOG_DIR: logDir,
            PGHOST: postgres.host,
            PGPORT: String(postgres.port),
            PGUSER: postgres.user,
            S3_ACCESS_KEY_ID: "local",
            S3_ENDPOINT: s3.endpoint,
            S3_REGION: "us-west-2",
            S3_SECRET_ACCESS_KEY: "local",
            TZ: "UTC",
        })
        admin = new pg.Client({
            database: "phylopic-source",
            host: postgres.host,
            port: postgres.port,
            user: postgres.superuser,
        })
        // The server is stopped while the API's pool is still open.
        admin.on("error", () => undefined)
        await admin.connect()
    })
    beforeEach(async () => {
        await rm(logDir, { force: true, recursive: true })
        s3.clear()
        await admin.query("TRUNCATE contributor, node, external, image")
        await admin.query("INSERT INTO contributor (uuid, name, email) VALUES ($1, 'Ann', 'ann@example.com')", [
            CONTRIBUTOR,
        ])
        for (const [uuid, text, parent] of [
            [ROOT, "Pan-Biota", null],
            [ANIMALIA, "Animalia", ROOT],
            [CHORDATA, "Chordata", ANIMALIA],
            [METAZOA, "Metazoa", ROOT],
        ] as const) {
            await admin.query("INSERT INTO node (uuid, names, parent_uuid) VALUES ($1, $2, $3)", [
                uuid,
                JSON.stringify([[{ class: "scientific", text }]]),
                parent,
            ])
        }
        await admin.query(
            "INSERT INTO image (uuid, contributor_uuid, specific_uuid, general_uuid, license) VALUES ($1, $2, $3, $4, $5)",
            [IMAGE, CONTRIBUTOR, CHORDATA, ANIMALIA, CC0],
        )
        await admin.query(
            "INSERT INTO external (authority, namespace, object_id, node_uuid, title) VALUES ('gbif.org', 'species', '1', $1, 'Metazoa')",
            [METAZOA],
        )
        s3.objects.set(UPLOAD, {
            body: Buffer.from("<svg></svg>"),
            modified: new Date(),
            tags: {
                contributor: CONTRIBUTOR,
                created: "2026-01-01T00:00:00.000Z",
                identifier: `phylopic.org/nodes/${CHORDATA}`,
                license: CC0,
                status: "submitted",
            },
            type: "image/svg+xml",
        })
    })
    afterAll(async () => {
        await admin?.end()
        await Promise.all([postgres?.stop(), s3?.stop(), logDir && rm(logDir, { force: true, recursive: true })])
    })
    return {
        get admin() {
            return admin
        },
        get s3() {
            return s3
        },
    }
}
