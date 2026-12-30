import BaseSourceClient, { createSourcePool, PoolClientProvider } from "@phylopic/source-client"
import { getSourceConfig } from "./getSourceConfig"

const CONFIG = getSourceConfig()
const POOL = createSourcePool(CONFIG.pg)

export default class SourceClient extends BaseSourceClient {
    constructor() {
        const provider = new PoolClientProvider(POOL, CONFIG.s3)
        super(provider)
        this.destroy = () => provider.destroy()
    }
    public readonly destroy: () => Promise<void>
    public readonly mode = CONFIG.mode
}
