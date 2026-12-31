import { Pool, type PoolConfig } from "pg"

export type CreateSourcePoolOptions = Pick<PoolConfig, "database">

/** One connection per serverless instance; matches `@phylopic/api` `PG_CLIENT_SERVICE`. */
export const createSourcePool = (options: CreateSourcePoolOptions = { database: "phylopic-source" }) => {
    const pool = new Pool({
        ...options,
        allowExitOnIdle: true,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 120_000,
        max: 1,
        min: 0,
    })
    // Without a listener, losing an idle connection would crash the process. The pool replaces it on the next request.
    pool.on("error", e => console.error("Lost an idle database connection:", e.message))
    return pool
}
