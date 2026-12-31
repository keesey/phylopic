import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { connectAPI } from "./connectAPI.mts"
import { createServer } from "./createServer.mts"

await createServer(await connectAPI()).connect(new StdioServerTransport())
