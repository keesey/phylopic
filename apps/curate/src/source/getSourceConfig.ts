import type { S3ClientConfig } from "@aws-sdk/client-s3"
import { parse } from "dotenv"
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { PoolConfig } from "pg"

type Env = Readonly<Record<string, string | undefined>>

export type SourceConfig = Readonly<{
    mode: "live" | "local"
    pg: Pick<PoolConfig, "database" | "host" | "password" | "port" | "user">
    s3: S3ClientConfig
}>

const LOCAL_HOST = "127.0.0.1"

const isLocalEndpoint = (endpoint: string | undefined) =>
    endpoint !== undefined && URL.canParse(endpoint) && new URL(endpoint).hostname === LOCAL_HOST

const readEnvLocal = (): Env => {
    const path = resolve(process.cwd(), ".env.local")
    return existsSync(path) ? parse(readFileSync(path, "utf8")) : {}
}

/**
 * `yarn dev:local` sets `CURATE_LOCAL`, and must never reach live data. Otherwise, `.env.local` takes precedence over
 * the shell, which may have `PG*` variables exported for `publish`.
 */
export const getSourceConfig = (env: Env = process.env, readFile: () => Env = readEnvLocal): SourceConfig => {
    const local = env.CURATE_LOCAL === "1"
    if (local && (env.PGHOST !== LOCAL_HOST || !isLocalEndpoint(env.S3_ENDPOINT))) {
        throw new Error("Local mode requires a local database and a local S3 endpoint.")
    }
    const values = local ? env : { ...env, ...readFile() }
    const required = (key: string) => {
        const value = values[key]
        if (!value) {
            throw new Error(`Missing environment variable: ${key}.`)
        }
        return value
    }
    return {
        mode: local ? "local" : "live",
        pg: {
            database: "phylopic-source",
            host: required("PGHOST"),
            password: local ? undefined : required("PGPASSWORD"),
            port: values.PGPORT ? Number(values.PGPORT) : undefined,
            user: required("PGUSER"),
        },
        s3: {
            credentials: {
                accessKeyId: required("S3_ACCESS_KEY_ID"),
                secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
            },
            region: required("S3_REGION"),
            ...(local ? { endpoint: values.S3_ENDPOINT, forcePathStyle: true } : null),
        },
    }
}
