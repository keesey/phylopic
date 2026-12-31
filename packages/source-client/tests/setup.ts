import type { Nomen } from "@phylopic/utils"
import pg from "pg"
import { afterAll, beforeAll, beforeEach } from "vitest"
import Client, { PoolClientProvider } from "../src/index"
import { type LocalPostgres, startLocalPostgres } from "../testing/localPostgres.mts"
import { type LocalS3, startLocalS3 } from "../testing/localS3.mts"

export const CONTRIBUTOR = "11111111-1111-4111-8111-111111111111"
export const ROOT = "22222222-2222-4222-8222-222222222222"
export const PARENT = "33333333-3333-4333-8333-333333333333"
export const CHILD = "44444444-4444-4444-8444-444444444444"
export const OTHER = "55555555-5555-4555-8555-555555555555"
export const IMAGE = "66666666-6666-4666-8666-666666666666"
export const NEW = "77777777-7777-4777-8777-777777777777"

/** A list holding one single-part scientific name. */
export const name = (text: string): readonly Nomen[] => [[{ class: "scientific", text }]]

/** Fresh database rows and an empty bucket for each test. */
export const useSource = () => {
    let postgres: LocalPostgres
    let s3: LocalS3
    let admin: pg.Client
    let pool: pg.Pool
    let provider: PoolClientProvider
    let client: InstanceType<typeof Client>
    beforeAll(async () => {
        ;[postgres, s3] = await Promise.all([startLocalPostgres(), startLocalS3()])
        const { host, port } = postgres
        admin = new pg.Client({ database: "phylopic-source", host, port, user: postgres.superuser })
        await admin.connect()
        pool = new pg.Pool({
            database: "phylopic-source",
            host,
            max: 1,
            port,
            // A cyclic lineage query never finishes on its own.
            statement_timeout: 2_000,
            user: postgres.user,
        })
    })
    beforeEach(async () => {
        await provider?.destroy()
        s3.clear()
        await admin.query("TRUNCATE contributor, node, external, image")
        await admin.query("INSERT INTO contributor (uuid, name, email) VALUES ($1, 'Ann', 'ann@example.com')", [
            CONTRIBUTOR,
        ])
        for (const [uuid, text, parent] of [
            [ROOT, "Pan-Biota", null],
            [PARENT, "Animalia", ROOT],
            [CHILD, "Chordata", PARENT],
            [OTHER, "Metazoa", ROOT],
        ] as const) {
            await admin.query(
                "INSERT INTO node (uuid, names, parent_uuid, modified) VALUES ($1, $2, $3, '2020-01-01')",
                [uuid, JSON.stringify(name(text)), parent],
            )
        }
        await admin.query(
            "INSERT INTO image (uuid, contributor_uuid, specific_uuid, general_uuid, license, modified) VALUES ($1, $2, $3, $4, 'https://creativecommons.org/publicdomain/zero/1.0/', '2020-01-01')",
            [IMAGE, CONTRIBUTOR, CHILD, OTHER],
        )
        await admin.query(
            "INSERT INTO external (authority, namespace, object_id, node_uuid, title) VALUES ('gbif.org', 'species', '1', $1, 'Metazoa')",
            [OTHER],
        )
        provider = new PoolClientProvider(pool, {
            credentials: { accessKeyId: "local", secretAccessKey: "local" },
            endpoint: s3.endpoint,
            forcePathStyle: true,
            region: "us-west-2",
        })
        client = new Client(provider)
    })
    afterAll(async () => {
        await provider?.destroy()
        await pool?.end()
        await admin?.end()
        await Promise.all([postgres?.stop(), s3?.stop()])
    })
    return {
        get admin() {
            return admin
        },
        get client() {
            return client
        },
        get provider() {
            return provider
        },
        get s3() {
            return s3
        },
    }
}
