import { describe, expect, it } from "vitest"
import { getSourceConfig } from "~/source/getSourceConfig"

const S3 = { S3_ACCESS_KEY_ID: "id", S3_REGION: "us-west-2", S3_SECRET_ACCESS_KEY: "key" }
const LOCAL = { ...S3, CURATE_LOCAL: "1", PGHOST: "127.0.0.1", PGUSER: "u", S3_ENDPOINT: "http://127.0.0.1:9000" }
const LIVE = { ...S3, PGHOST: "db.example.com", PGPASSWORD: "p", PGUSER: "phylopic_source" }

describe("getSourceConfig", () => {
    it("prefers .env.local over the shell for live data", () => {
        const config = getSourceConfig({ PGUSER: "phylopic_publish" }, () => LIVE)
        expect(config).toMatchObject({ mode: "live", pg: { host: "db.example.com", user: "phylopic_source" } })
        expect(config.s3.endpoint).toBeUndefined()
    })

    it("ignores .env.local in local mode", () => {
        const config = getSourceConfig(LOCAL, () => LIVE)
        expect(config).toMatchObject({
            mode: "local",
            pg: { host: "127.0.0.1" },
            s3: { endpoint: "http://127.0.0.1:9000" },
        })
    })

    it.each([
        ["a remote database", { PGHOST: "db.example.com" }],
        ["no S3 endpoint", { S3_ENDPOINT: undefined }],
        ["a remote S3 endpoint", { S3_ENDPOINT: "https://s3.amazonaws.com" }],
    ])("refuses local mode with %s", (_, override) => {
        expect(() => getSourceConfig({ ...LOCAL, ...override }, () => ({}))).toThrow("Local mode")
    })

    it("names a missing variable", () => {
        expect(() => getSourceConfig({ ...LIVE, PGPASSWORD: undefined }, () => ({}))).toThrow("PGPASSWORD")
    })
})
