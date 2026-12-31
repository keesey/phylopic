import { isDefined, type ObjectID } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import type { ExternalID } from "~/records/records"
import packageJson from "../../package.json"
import { isTrinomial } from "./names"

export type ExternalTaxon = ExternalID & Readonly<{ names: readonly string[]; title: string }>

export type AcceptedTaxon = ExternalID & Readonly<{ title: string }>

export type ExternalLineage = Readonly<{
    /** Set if the database considers the taxon to be a synonym of another. */
    accepted?: AcceptedTaxon
    /** Whether missing ancestors should be created too, or skipped in favor of the closest one that exists. */
    createAncestors: boolean
    /** Leafward to rootward, starting with the taxon itself. */
    taxa: readonly ExternalTaxon[]
}>

const TIMEOUT = 30_000

export const fetchJSON = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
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
        Readonly<{
            accepted?: string
            acceptedKey?: number
            canonicalName?: string
            key: number
            scientificName?: string
        }> &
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
        ...(usage.acceptedKey && usage.acceptedKey !== usage.key
            ? {
                  accepted: {
                      authority: "gbif.org",
                      namespace: "species",
                      objectID: String(usage.acceptedKey),
                      title: usage.accepted ?? "[Unnamed]",
                  },
              }
            : null),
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
            // A subspecies is never a synonym of its species.
            names: [name, ...(isTrinomial(name) ? synonyms : synonyms.filter(synonym => !isTrinomial(synonym)))],
            namespace: "taxonomy",
            objectID: String(ott_id),
            title: unique_name || name,
        })),
    }
}

const fetchPBDB = async (objectID: ObjectID): Promise<ExternalLineage> => {
    const { records } = await fetchJSON<{
        records: readonly Readonly<{ acc?: string; acn?: string; nam: string; oid: string }>[]
    }>(`https://paleobiodb.org/data1.2/taxa/list.json?id=txn:${encodeURIComponent(objectID)}&rel=all_parents`)
    const taxon = records.at(-1)
    return {
        ...(taxon?.acc && taxon.acc !== taxon.oid
            ? {
                  accepted: {
                      authority: "paleobiodb.org",
                      namespace: "txn",
                      objectID: taxon.acc.replace(/^txn:/, ""),
                      title: taxon.acn ?? "[Unnamed]",
                  },
              }
            : null),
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

export const NCBI_API_URL = "https://api.ncbi.nlm.nih.gov/datasets/v2/taxonomy/taxon"

/** The root, and "cellular organisms". Automatic linking in `publish` ignores these too. */
const NCBI_IGNORED = new Set([1, 131567])

const fetchNCBI = async (objectID: ObjectID): Promise<ExternalLineage> => {
    type Taxonomy = Readonly<{ lineage?: readonly number[]; organism_name: string; tax_id: number }>
    const fetchTaxa = async (ids: string) => {
        const { taxonomy_nodes = [] } = await fetchJSON<{ taxonomy_nodes?: readonly { taxonomy?: Taxonomy }[] }>(
            `${NCBI_API_URL}/${encodeURIComponent(ids)}`,
        )
        return taxonomy_nodes.map(({ taxonomy }) => taxonomy).filter(isDefined)
    }
    // The service would take a name, or several IDs, in place of one ID.
    const [taxon] = /^\d+$/.test(objectID) ? await fetchTaxa(objectID) : []
    if (!taxon) {
        return { createAncestors: false, taxa: [] }
    }
    const ancestorIDs = (taxon.lineage ?? []).filter(id => !NCBI_IGNORED.has(id)).reverse()
    const names = new Map(
        (ancestorIDs.length ? await fetchTaxa(ancestorIDs.join(",")) : []).map(ancestor => [
            ancestor.tax_id,
            ancestor.organism_name,
        ]),
    )
    const create = (id: number | string, name: string): ExternalTaxon => ({
        authority: "ncbi.nlm.nih.gov",
        names: [name],
        namespace: "taxid",
        objectID: String(id),
        title: name,
    })
    const taxa = ancestorIDs.map(id => create(id, names.get(id) ?? "[Unnamed]"))
    // An ID that has been merged into another leads to the current one.
    return String(taxon.tax_id) === objectID
        ? { createAncestors: false, taxa: [create(objectID, taxon.organism_name), ...taxa] }
        : {
              accepted: create(taxon.tax_id, taxon.organism_name),
              createAncestors: false,
              taxa: [create(objectID, taxon.organism_name), ...taxa],
          }
}

const FETCHERS: Readonly<Record<string, (objectID: ObjectID) => Promise<ExternalLineage>>> = {
    "gbif.org/species": fetchGBIF,
    "ncbi.nlm.nih.gov/taxid": fetchNCBI,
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
