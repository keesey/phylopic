import { HeadObjectCommand, type S3Client } from "@aws-sdk/client-s3"
import { describe, expect, it, vi } from "vitest"
import { objectExists } from "./objectExists"

describe("objectExists", () => {
    const input = { Bucket: "bucket", Key: "key.json" }
    it("returns true when HeadObject succeeds", async () => {
        const send = vi.fn().mockResolvedValue({})
        const client = { send } as unknown as S3Client
        await expect(objectExists(client, input)).resolves.toBe(true)
        expect(send).toHaveBeenCalledOnce()
        expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand)
    })
    it("returns false when the object is not found", async () => {
        const error = Object.assign(new Error("NotFound"), {
            $fault: "client",
            $metadata: { httpStatusCode: 404 },
            name: "NotFound",
        })
        const send = vi.fn().mockRejectedValue(error)
        const client = { send } as unknown as S3Client
        await expect(objectExists(client, input)).resolves.toBe(false)
    })
    it("rethrows AWS server errors", async () => {
        const error = Object.assign(new Error("InternalError"), {
            $fault: "server",
            $metadata: { httpStatusCode: 500 },
            name: "InternalError",
        })
        const send = vi.fn().mockRejectedValue(error)
        const client = { send } as unknown as S3Client
        await expect(objectExists(client, input)).rejects.toBe(error)
    })
    it("rethrows errors that are not from AWS", async () => {
        const error = new Error("Network failure")
        const send = vi.fn().mockRejectedValue(error)
        const client = { send } as unknown as S3Client
        await expect(objectExists(client, input)).rejects.toBe(error)
    })
})
