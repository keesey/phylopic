/** An error whose message is meant for the caller. */
export class HTTPError extends Error {
    constructor(
        public readonly status: number,
        message: string,
        public readonly details?: Readonly<Record<string, unknown>>,
    ) {
        super(message)
    }
}
