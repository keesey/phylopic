import type { ClientBase } from "pg"
import type { PGClientProvider } from "../../interfaces/PGClientProvider"

const ACTIVE = new WeakSet<ClientBase>()

/**
 * Runs a callback in a transaction, rolling back if it throws. A nested call joins the outer transaction. Calls on the
 * same provider must not overlap, since they share a connection.
 */
export const transact = async <T>(
    provider: PGClientProvider,
    callback: (client: ClientBase) => Promise<T>,
): Promise<T> => {
    const client = await provider.getPG()
    if (ACTIVE.has(client)) {
        return callback(client)
    }
    ACTIVE.add(client)
    try {
        await client.query("BEGIN")
        const result = await callback(client)
        // PostgreSQL answers COMMIT with ROLLBACK, without an error, if a statement failed and the error was swallowed.
        const { command } = await client.query("COMMIT")
        if (command !== "COMMIT") {
            throw new Error("The transaction was rolled back.")
        }
        return result
    } catch (e) {
        await client.query("ROLLBACK").catch(console.error)
        throw e
    } finally {
        ACTIVE.delete(client)
    }
}
