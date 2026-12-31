import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import dotenv from "dotenv"
import { readFile } from "node:fs/promises"
import { createServer } from "./createServer.mts"
import { CurationAPI } from "./CurationAPI.mts"

/** Takes only the token from the API's configuration, which also holds credentials that this process does not need. */
const readToken = async () => {
    try {
        return dotenv.parse(await readFile(new URL("../.env.local", import.meta.url), "utf8")).CURATE_API_TOKEN
    } catch {
        return undefined
    }
}

const token = process.env.CURATE_API_TOKEN || (await readToken()) || "local"
const api = new CurationAPI(process.env.CURATE_API_URL || "http://127.0.0.1:3005", token)
await createServer(api).connect(new StdioServerTransport())
