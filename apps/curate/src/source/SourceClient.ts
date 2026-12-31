import BaseSourceClient, { createSourcePool, PoolClientProvider } from "@phylopic/source-client"
import { getSourceConfig } from "./getSourceConfig"

const CONFIG = getSourceConfig()
const POOL = createSourcePool(CONFIG.pg)

if (new Date().getTimezoneOffset() !== 0) {
    // Timestamp columns have no time zone, so they are read in the zone of this process, but are written in UTC.
    throw new Error("Run this app with TZ=UTC. Otherwise, dates will be misread.")
}

export default class SourceClient extends BaseSourceClient {
    constructor() {
        const provider = new PoolClientProvider(POOL, CONFIG.s3)
        super(provider)
        this.provider = provider
        this.destroy = () => provider.destroy()
    }
    public readonly destroy: () => Promise<void>
    public readonly mode = CONFIG.mode
    declare public readonly provider: PoolClientProvider
}
