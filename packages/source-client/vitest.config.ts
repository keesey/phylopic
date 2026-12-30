import { defineConfig } from "vitest/config"

export default defineConfig({
    test: {
        environment: "node",
        hookTimeout: 60_000,
        include: ["tests/**/*.test.ts"],
        // Workspace packages are symlinked, so Vite would transform their builds and fail on Node.js built-ins.
        server: { deps: { external: [/\/packages\/[^/]+\/dist\//] } },
    },
})
