import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { fetchExternalLineage } from "~/taxonomy/fetchExternalLineage"
import { parseIdentifier } from "~/taxonomy/nodes"

/** A taxon's lineage in an external database, leafward to rootward, with the nodes that are linked to it. */
export default createHandler({
    GET: async ({ client, query: { identifier } }) => {
        const lineage = await fetchExternalLineage(parseIdentifier(identifier))
        if (!lineage) {
            throw new HTTPError(400, "That is a PhyloPic node, not an external taxon.")
        }
        const nodes = await client.nodes.resolve(lineage.taxa)
        const identify = (taxon: Readonly<{ authority: string; namespace: string; objectID: string }>) =>
            [taxon.authority, taxon.namespace, taxon.objectID].map(encodeURIComponent).join("/")
        return {
            accepted: lineage.accepted && {
                identifier: identify(lineage.accepted),
                name: lineage.accepted.title,
            },
            items: lineage.taxa.map(taxon => ({
                identifier: identify(taxon),
                names: taxon.names,
                node: nodes[identify(taxon)] ?? null,
            })),
        }
    },
})
