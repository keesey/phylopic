import { isDefined } from "@phylopic/utils"
import { HTTPError } from "~/http/HTTPError"
import { fetchJSON, NCBI_API_URL } from "./fetchExternalLineage"

export type ExternalMatch = Readonly<{
    /** The taxon that the database uses instead, if this is a synonym. */
    accepted?: Readonly<{ identifier: string; name: string }>
    commonNames?: readonly string[]
    extinct?: boolean
    /** Set if the spelling differs from the text searched for. */
    fuzzy?: true
    /** For telling homonyms apart. */
    group: string
    identifier: string
    name: string
    rank: string
}>

const LIMIT = 8
const GBIF_BACKBONE = "d7dddbf4-2cf0-4f39-9b2a-bb099caae36c"
const PBDB_RANKS: Readonly<Record<string, string>> = {
    "2": "subspecies",
    "3": "species",
    "4": "subgenus",
    "5": "genus",
    "9": "family",
    "13": "order",
    "17": "class",
    "20": "phylum",
}

const joinGroup = (...names: readonly (string | undefined)[]) =>
    names.filter(name => name && !/^NO_\w+_SPECIFIED$/.test(name)).join(" > ")

const searchGBIF = async (text: string): Promise<readonly ExternalMatch[]> => {
    const search = new URLSearchParams({ datasetKey: GBIF_BACKBONE, limit: "40", q: text })
    search.append("qField", "SCIENTIFIC")
    search.append("qField", "VERNACULAR")
    const { results } = await fetchJSON<{
        results: readonly Readonly<{
            accepted?: string
            acceptedKey?: number
            canonicalName?: string
            class?: string
            extinct?: boolean
            family?: string
            key: number
            kingdom?: string
            order?: string
            rank?: string
            scientificName: string
            vernacularNames?: readonly Readonly<{ language?: string; vernacularName: string }>[]
        }>[]
    }>(`https://api.gbif.org/v1/species/search?${search}`)
    const lowerCase = text.toLowerCase()
    // GBIF may list subspecies and misspellings ahead of an exact match.
    const isExact = ({ canonicalName }: (typeof results)[number]) => canonicalName?.toLowerCase() === lowerCase
    return [...results.filter(isExact), ...results.filter(result => !isExact(result))].slice(0, LIMIT).map(result => ({
        ...(result.acceptedKey
            ? {
                  accepted: {
                      identifier: `gbif.org/species/${result.acceptedKey}`,
                      name: result.accepted ?? "[Unnamed]",
                  },
              }
            : null),
        commonNames: [
            ...new Set(
                (result.vernacularNames ?? [])
                    .filter(({ language }) => language === "eng")
                    .map(({ vernacularName }) => vernacularName),
            ),
        ].slice(0, LIMIT),
        extinct: result.extinct,
        group: joinGroup(result.kingdom, result.class, result.order, result.family),
        identifier: `gbif.org/species/${result.key}`,
        name: result.scientificName,
        rank: result.rank?.toLowerCase() ?? "",
    }))
}

const searchNCBI = async (text: string): Promise<readonly ExternalMatch[]> => {
    type Taxon = Readonly<{ name: string }>
    const { reports = [] } = await fetchJSON<{
        reports?: readonly Readonly<{
            taxonomy?: Readonly<{
                classification?: Readonly<Partial<Record<"class" | "family" | "kingdom" | "order", Taxon>>>
                curator_common_name?: string
                current_scientific_name: Taxon & Readonly<{ authority?: string }>
                group_name?: string
                rank?: string
                tax_id: number | string
            }>
        }>[]
    }>(`${NCBI_API_URL}/${encodeURIComponent(text)}/dataset_report`)
    const lowerCase = text.toLowerCase()
    return reports
        .map(({ taxonomy }) => taxonomy)
        .filter(isDefined)
        .slice(0, LIMIT)
        .map(({ classification, curator_common_name, current_scientific_name, group_name, rank, tax_id }) => {
            const identifier = `ncbi.nlm.nih.gov/taxid/${tax_id}`
            const { authority, name } = current_scientific_name
            const isSynonym = ![name, curator_common_name].some(other => other?.toLowerCase() === lowerCase)
            return {
                // NCBI gives synonyms no identifiers of their own.
                ...(isSynonym ? { accepted: { identifier, name } } : null),
                commonNames: curator_common_name ? [curator_common_name] : [],
                group:
                    joinGroup(
                        ...(["kingdom", "class", "order", "family"] as const).map(key => classification?.[key]?.name),
                    ) ||
                    (group_name ?? ""),
                identifier,
                name: isSynonym ? text : [name, authority].filter(isDefined).join(" "),
                rank: rank?.toLowerCase().replaceAll("_", " ") ?? "",
            }
        })
}

const searchOTOL = async (text: string): Promise<readonly ExternalMatch[]> => {
    const { results } = await fetchJSON<{
        results: readonly Readonly<{
            matches: readonly Readonly<{
                is_approximate_match: boolean
                is_synonym: boolean
                matched_name: string
                taxon: Readonly<{ ott_id: number; rank: string; unique_name: string }>
            }>[]
        }>[]
    }>("https://api.opentreeoflife.org/v3/tnrs/match_names", {
        body: JSON.stringify({ do_approximate_matching: true, names: [text] }),
        headers: { "content-type": "application/json" },
        method: "POST",
    })
    return results
        .flatMap(({ matches }) => matches)
        .slice(0, LIMIT)
        .map(({ is_approximate_match, is_synonym, matched_name, taxon }) => {
            const identifier = `opentreeoflife.org/taxonomy/${taxon.ott_id}`
            return {
                // Open Tree of Life gives synonyms no identifiers of their own.
                ...(is_synonym ? { accepted: { identifier, name: taxon.unique_name } } : null),
                ...(is_approximate_match ? { fuzzy: true as const } : null),
                group: /\((.+)\)$/.exec(taxon.unique_name)?.[1] ?? "",
                identifier,
                name: matched_name,
                rank: taxon.rank,
            }
        })
}

const searchPBDB = async (text: string): Promise<readonly ExternalMatch[]> => {
    const { records } = await fetchJSON<{
        records: readonly Readonly<{
            acc?: string
            acn?: string
            att?: string
            cll?: string
            ext?: string
            fml?: string
            nam: string
            odl?: string
            oid: string
            phl?: string
            rnk?: number
        }>[]
    }>(`https://paleobiodb.org/data1.2/taxa/list.json?${new URLSearchParams({ name: text, show: "attr,class" })}`)
    const identify = (oid: string) => `paleobiodb.org/${oid.replace(":", "/")}`
    return records.slice(0, LIMIT).map(record => ({
        // An accepted name with the same identifier is a recombination of the same taxon.
        ...(record.acc && record.acn ? { accepted: { identifier: identify(record.acc), name: record.acn } } : null),
        extinct: record.ext === undefined ? undefined : record.ext === "0",
        group: joinGroup(record.phl, record.cll, record.odl, record.fml),
        identifier: identify(record.oid),
        name: [record.nam, record.att].filter(isDefined).join(" "),
        rank: PBDB_RANKS[String(record.rnk)] ?? "",
    }))
}

const SEARCHES: Readonly<Record<string, (text: string) => Promise<readonly ExternalMatch[]>>> = {
    "gbif.org": searchGBIF,
    "ncbi.nlm.nih.gov": searchNCBI,
    "opentreeoflife.org": searchOTOL,
    "paleobiodb.org": searchPBDB,
}

/** Reports a database that could not be searched, so that it is not mistaken for one without a match. */
export const searchExternalTaxa = async (text: string) => {
    const matches: ExternalMatch[] = []
    const unavailable: { authority: string; message: string }[] = []
    await Promise.all(
        Object.entries(SEARCHES).map(async ([authority, search]) => {
            try {
                matches.push(...(await search(text)))
            } catch (e) {
                if (!(e instanceof HTTPError)) {
                    console.error(e)
                }
                unavailable.push({
                    authority,
                    message: e instanceof HTTPError ? e.message : `The response from ${authority} was not understood.`,
                })
            }
        }),
    )
    return {
        matches: matches.sort((a, b) => a.identifier.split("/")[0].localeCompare(b.identifier.split("/")[0])),
        unavailable,
    }
}
