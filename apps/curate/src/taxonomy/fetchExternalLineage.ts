import { isDefined, type ObjectID } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import type { ExternalID } from "~/records/records"
import packageJson from "../../package.json"

export type ExternalTaxon = ExternalID & Readonly<{ names: readonly string[]; title: string }>

export type ExternalLineage = Readonly<{
    /** Whether missing ancestors should be created too, or skipped in favor of the closest one that exists. */
    createAncestors: boolean
    /** Leafward to rootward, starting with the taxon itself. */
    taxa: readonly ExternalTaxon[]
}>

const TIMEOUT = 30_000

const fetchJSON = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    let response: Response
    try {
        response = await fetch(url, {
            ...init,
            headers: {
                accept: "application/json",
                "user-agent": `PhyloPic Curate/${packageJson.version}`,
                ...init.headers,
            },
            signal: AbortSignal.timeout(TIMEOUT),
        })
    } catch (e) {
        console.error(e)
        throw new HTTPError(502, `Could not reach ${new URL(url).hostname}.`)
    }
    if (!response.ok) {
        throw new HTTPError(
            response.status === 404 ? 404 : 502,
            `${new URL(url).hostname} responded with status ${response.status}.`,
        )
    }
    return (await response.json()) as T
}

const fetchGBIF = async (objectID: ObjectID): Promise<ExternalLineage> => {
    const RANKS = ["species", "genus", "family", "order", "class", "phylum", "kingdom"] as const
    const usage = await fetchJSON<
        Readonly<{ canonicalName?: string; key: number; scientificName?: string }> &
            Readonly<Partial<Record<(typeof RANKS)[number], string> & Record<`${(typeof RANKS)[number]}Key`, number>>>
    >(`https://api.gbif.org/v1/species/${encodeURIComponent(objectID)}`)
    const create = (key: number, names: readonly (string | undefined)[]): ExternalTaxon => {
        const defined = names.filter(isDefined)
        return {
            authority: "gbif.org",
            names: defined,
            namespace: "species",
            objectID: String(key),
            title: defined[0] ?? "[Unnamed]",
        }
    }
    const ancestors = RANKS.map(rank => ({ key: usage[`${rank}Key`], name: usage[rank] })).filter(
        ({ key }, index, array) =>
            key !== undefined && key !== usage.key && array.findIndex(other => other.key === key) === index,
    )
    return {
        createAncestors: false,
        taxa: [
            create(usage.key, [usage.scientificName, usage.canonicalName]),
            ...ancestors.map(({ key, name }) => create(key!, [name])),
        ],
    }
}

const fetchOTOL = async (objectID: ObjectID): Promise<ExternalLineage> => {
    type Taxon = Readonly<{ name: string; ott_id: number; synonyms?: readonly string[]; unique_name: string }>
    const taxon = await fetchJSON<Taxon & Readonly<{ lineage?: readonly Taxon[] }>>(
        "https://api.opentreeoflife.org/v3/taxonomy/taxon_info",
        {
            body: JSON.stringify({ include_lineage: true, ott_id: parseInt(objectID, 10) }),
            headers: { "content-type": "application/json" },
            method: "POST",
        },
    )
    return {
        createAncestors: true,
        taxa: [taxon, ...(taxon.lineage ?? [])].map(({ name, ott_id, synonyms = [], unique_name }) => ({
            authority: "opentreeoflife.org",
            names: [name, ...synonyms],
            namespace: "taxonomy",
            objectID: String(ott_id),
            title: unique_name || name,
        })),
    }
}

const fetchPBDB = async (objectID: ObjectID): Promise<ExternalLineage> => {
    const { records } = await fetchJSON<{ records: readonly Readonly<{ nam: string; oid: string }>[] }>(
        `https://paleobiodb.org/data1.2/taxa/list.json?id=txn:${encodeURIComponent(objectID)}&rel=all_parents`,
    )
    return {
        createAncestors: true,
        // Listed rootward to leafward.
        taxa: [...records].reverse().map(({ nam, oid }) => ({
            authority: "paleobiodb.org",
            names: [nam],
            namespace: "txn",
            objectID: oid.replace(/^txn:/, ""),
            title: nam,
        })),
    }
}

const FETCHERS: Readonly<Record<string, (objectID: ObjectID) => Promise<ExternalLineage>>> = {
    "gbif.org/species": fetchGBIF,
    "opentreeoflife.org/taxonomy": fetchOTOL,
    "paleobiodb.org/txn": fetchPBDB,
}

/** Returns `null` for a PhyloPic node, which needs no import. */
export const fetchExternalLineage = async ({
    authority,
    namespace,
    objectID,
}: ExternalID): Promise<ExternalLineage | null> => {
    const key = `${authority}/${namespace}`
    if (key === "phylopic.org/nodes") {
        return null
    }
    if (!Object.hasOwn(FETCHERS, key)) {
        throw new HTTPError(
            400,
            `Cannot import from ${key}. Supported: phylopic.org/nodes, ${Object.keys(FETCHERS).join(", ")}.`,
        )
    }
    const lineage = await FETCHERS[key](objectID)
    if (!lineage.taxa.length) {
        throw new HTTPError(404, `No such taxon: ${key}/${objectID}.`)
    }
    return lineage
}
