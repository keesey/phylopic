import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type * as SourceConfigModule from "~/source/getSourceConfig"
import { call, CONTRIBUTOR, HASH, REASON, useAPI } from "./setup"

const { config, send } = vi.hoisted(() => ({ config: { mode: "live" }, send: vi.fn() }))

// Never the real service, since these tests pretend to be in live mode.
vi.mock("@aws-sdk/client-ses", () => ({
    SendEmailCommand: class {
        constructor(readonly input: unknown) {}
    },
    SESClient: class {
        destroy() {}
        send = send
    },
}))

vi.mock("~/source/getSourceConfig", async importOriginal => {
    const { getSourceConfig } = await importOriginal<typeof SourceConfigModule>()
    return {
        getSourceConfig: () => ({
            ...getSourceConfig(),
            get mode() {
                return config.mode
            },
        }),
    }
})

const EMAIL = { body: "Where is <this> from?\n\nThanks!", subject: "Your submission" }
const post = (body: object = {}) =>
    call("contributors/[uuid]/email", {
        body: { ...EMAIL, ...REASON, ...body },
        method: "POST",
        query: { uuid: CONTRIBUTOR },
    })
const listOperations = async () => (await call("operations/index")).body.items

describe("emailing a contributor", () => {
    const source = useAPI()

    beforeEach(() => {
        config.mode = "live"
        send.mockReset().mockResolvedValue({})
        vi.stubEnv("SES_ACCESS_KEY_ID", "test")
        vi.stubEnv("SES_REGION", "us-west-2")
        vi.stubEnv("SES_SECRET_ACCESS_KEY", "test")
    })
    afterEach(() => {
        vi.unstubAllEnvs()
        vi.restoreAllMocks()
    })

    it("sends the email, keeping their submission and never showing the address", async () => {
        const { body, status } = await post()
        expect(status).toBe(200)
        expect(body.warnings).toEqual([])
        expect(send).toHaveBeenCalledTimes(1)
        expect(send.mock.calls[0][0].input).toMatchObject({
            Destination: { ToAddresses: ["ann@example.com"] },
            Message: {
                Body: {
                    Html: { Data: "<body><p>Where is &lt;this&gt; from?</p><p>Thanks!</p></body>" },
                    Text: { Data: EMAIL.body },
                },
                Subject: { Data: EMAIL.subject },
            },
        })
        expect((await call("submissions/[hash]/index", { query: { hash: HASH } })).status).toBe(200)
        const operations = await listOperations()
        expect(operations).toMatchObject([
            { operation: "email-contributor", result: { email: EMAIL }, status: "committed", undoable: false },
        ])
        expect(JSON.stringify([body, operations])).not.toContain("ann@example.com")
    })

    it("sends nothing in a dry run", async () => {
        expect((await post({ dryRun: true })).body.result).toEqual({ email: EMAIL })
        expect(send).not.toHaveBeenCalled()
        expect(await listOperations()).toEqual([])
    })

    it.each([false, true])("refuses if email is not configured (dry run: %s)", async dryRun => {
        vi.stubEnv("SES_SECRET_ACCESS_KEY", "")
        const { body, status } = await post({ dryRun })
        expect(status).toBe(503)
        expect(body.message).toContain("SES_*")
        expect(send).not.toHaveBeenCalled()
        expect(await listOperations()).toEqual([])
    })

    it("fails if the service refuses the email", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined)
        send.mockRejectedValue(new Error("Rejected: ann@example.com"))
        const { body, status } = await post()
        expect(status).toBe(502)
        expect(JSON.stringify(body)).not.toContain("ann@example.com")
        expect(await listOperations()).toMatchObject([{ status: "failed" }])
    })

    it("refuses if the contributor has no address", async () => {
        await source.admin.query("UPDATE contributor SET email = NULL")
        expect((await post()).status).toBe(409)
        expect(send).not.toHaveBeenCalled()
    })

    it("only warns in local mode", async () => {
        config.mode = "local"
        vi.spyOn(console, "info").mockImplementation(() => undefined)
        const { body, status } = await post()
        expect(status).toBe(200)
        expect(body.warnings[0]).toContain("local mode")
        expect(send).not.toHaveBeenCalled()
    })
})
