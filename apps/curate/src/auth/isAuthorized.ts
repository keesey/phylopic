const digest = async (value: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))

/** Denies everything if no token is configured. */
export const isAuthorized = async (header: string | null, token: string | undefined) => {
    if (!token || !header?.startsWith("Bearer ")) {
        return false
    }
    // Comparing digests in full keeps the timing independent of how much of the token matches.
    const [actual, expected] = await Promise.all([digest(header.slice("Bearer ".length)), digest(token)])
    return actual.reduce((difference, byte, index) => difference | (byte ^ expected[index]), 0) === 0
}
