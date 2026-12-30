import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { middleware } from "../middleware"

const request = async (authorization?: string) =>
    (
        await middleware(
            new NextRequest("http://127.0.0.1:3005/api/status", { headers: authorization ? { authorization } : {} }),
        )
    ).status

describe("middleware", () => {
    afterEach(() => vi.unstubAllEnvs())

    it("accepts only the configured token", async () => {
        vi.stubEnv("CURATE_API_TOKEN", "secret")
        expect(await request("Bearer secret")).toBe(200)
        expect(await request("Bearer secret2")).toBe(401)
        expect(await request("secret")).toBe(401)
        expect(await request()).toBe(401)
    })

    it("denies everything when no token is configured", async () => {
        vi.stubEnv("CURATE_API_TOKEN", "")
        expect(await request("Bearer ")).toBe(401)
        expect(await request("Bearer undefined")).toBe(401)
    })
})
