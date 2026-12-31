type QueryValue = number | string | undefined

const LOOPBACK = ["127.0.0.1", "[::1]", "localhost"]

export class APIError extends Error {
    readonly status: number
    constructor(status: number, message: string) {
        super(message)
        this.status = status
    }
}

/** Joins path segments, encoding each, so that a value cannot lead to another route. */
export const path = (...segments: readonly string[]) => segments.map(encodeURIComponent).join("/")

/** Reads from the curation API. It has no means of writing. */
export class CurationAPI {
    private readonly baseURL: URL
    private readonly token: string
    constructor(baseURL: string, token: string) {
        this.baseURL = new URL(baseURL)
        this.token = token
        if (!LOOPBACK.includes(this.baseURL.hostname)) {
            throw new Error("The curation API must be on this machine, since its token is sent to it.")
        }
    }
    async file(route: string) {
        const response = await this.fetch(route)
        return {
            data: Buffer.from(await response.arrayBuffer()),
            type: (response.headers.get("content-type") ?? "").split(";")[0].trim(),
        }
    }
    async json<T>(route: string, query?: Readonly<Record<string, QueryValue | readonly string[]>>) {
        return (await (await this.fetch(route, query)).json()) as T
    }
    private async fetch(route: string, query: Readonly<Record<string, QueryValue | readonly string[]>> = {}) {
        const url = new URL(`/api/${route}`, this.baseURL)
        for (const [key, value] of Object.entries(query)) {
            for (const item of [value].flat()) {
                if (item !== undefined) {
                    url.searchParams.append(key, String(item))
                }
            }
        }
        let response: Response
        try {
            response = await fetch(url, {
                headers: { authorization: `Bearer ${this.token}` },
                redirect: "error",
                signal: AbortSignal.timeout(60_000),
            })
        } catch (e) {
            throw new APIError(
                503,
                e instanceof Error && e.name === "TimeoutError"
                    ? "The curation API took too long to respond."
                    : `Could not reach the curation API at ${this.baseURL.origin}. Ask the curator to start it, with \`yarn dev\` or \`yarn dev:local\` in apps/curate.`,
            )
        }
        if (response.status === 401) {
            throw new APIError(
                401,
                "The curation API did not accept the token. The API and this MCP server must have the same `CURATE_API_TOKEN`.",
            )
        }
        if (!response.ok) {
            const { message } = (await response.json().catch(() => ({}))) as { message?: string }
            throw new APIError(response.status, message ?? `The curation API responded with status ${response.status}.`)
        }
        return response
    }
}
