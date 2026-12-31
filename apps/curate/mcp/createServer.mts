import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js"
import type { External, Image, Node, Submission } from "@phylopic/source-models"
import { readFile } from "node:fs/promises"
import { z } from "zod"
import { APIError, type CurationAPI, path } from "./CurationAPI.mts"
import { INSTRUCTIONS } from "./instructions.mts"
import { mapConcurrently } from "./mapConcurrently.mts"
import { describeOutline, matchOutlines, trace } from "./outline.mts"
import { arrange, render, type Rendering } from "./render.mts"
import { SilhouetteIndex } from "./SilhouetteIndex.mts"

type List<T> = Readonly<{ items: readonly T[]; next?: number | string }>
type NodeRecord = Node & Readonly<{ uuid: string }>
type ImageRecord = Image & Readonly<{ uuid: string }>
type Single<T> = Readonly<{ data: T; fingerprint: string }>
type ExternalSearch = Readonly<{
    items: readonly (Readonly<Record<string, unknown>> & Readonly<{ node: NodeRecord | null }>)[]
    unavailable: readonly unknown[]
}>
type ExternalLineage = Readonly<{
    accepted?: unknown
    items: readonly Readonly<{ identifier: string; names: readonly string[]; node: NodeRecord | null }>[]
}>
type Illustration = Readonly<{
    cladeImages: number
    closestIllustratedAncestor: Readonly<{ cladeImages: number; node: NodeRecord }> | null
    generalNodes: readonly Readonly<{ images: number; node: NodeRecord | null }>[]
    specificImages: number
}>

const GUIDES = ["submissions", "nodes", "taxonomy", "maintenance"] as const
const MAX_TILES = 12
/** How many images to compare exactly in a search. Known copies ranked within the first 20 by description. */
const SHORTLIST = 24
const NODE_PREFIX = "phylopic.org/nodes/"

const hash = z.string().regex(/^[0-9a-f]{64}$/i)
const page = z.number().int().min(0).optional().describe("From `next` in the previous page. Omit for the first page.")
const target = z.discriminatedUnion("type", [
    z.object({ hash, type: z.literal("submission") }),
    z.object({ type: z.literal("image"), uuid: z.string().uuid() }),
])
type Target = z.infer<typeof target>

const summarizeNode = ({ names, parent, uuid }: NodeRecord) => ({
    names: names.map(name => name.map(({ text }) => text).join(" ")),
    parent,
    uuid,
})

const summarizeList = <T, U>({ items, next }: List<T>, summarize: (item: T) => U) => ({
    items: items.map(summarize),
    next,
})

const getMessage = (e: unknown) => (e instanceof Error ? e.message : String(e))

const text = (value: unknown): CallToolResult["content"][number] => ({
    text: JSON.stringify(value, null, 1),
    type: "text",
})

const picture = (png: Buffer): CallToolResult["content"][number] => ({
    data: png.toString("base64"),
    mimeType: "image/png",
    type: "image",
})

const orNull = async <T,>(promise: Promise<T>) => {
    try {
        return await promise
    } catch (e) {
        if (e instanceof APIError && e.status === 404) {
            return null
        }
        throw e
    }
}

export const createServer = (api: CurationAPI, index = new SilhouetteIndex(api)) => {
    const server = new McpServer({ name: "phylopic-curate", version: "0.1.0" }, { instructions: INSTRUCTIONS })

    // The SDK's own types are too deep for TypeScript to infer through a wrapper.
    const registerTool = server.registerTool.bind(server) as unknown as (
        name: string,
        config: Readonly<{ annotations: ToolAnnotations; description: string; inputSchema: z.ZodRawShape }>,
        callback: (args: never) => Promise<CallToolResult>,
    ) => void

    const register = <Shape extends z.ZodRawShape>(
        name: string,
        description: string,
        inputSchema: Shape,
        run: (args: z.objectOutputType<Shape, z.ZodTypeAny>) => Promise<CallToolResult["content"]>,
        openWorldHint = false,
    ) =>
        registerTool(
            name,
            { annotations: { openWorldHint, readOnlyHint: true }, description, inputSchema },
            async (args: z.objectOutputType<Shape, z.ZodTypeAny>) => {
                try {
                    return { content: await run(args) }
                } catch (e) {
                    return { content: [{ text: getMessage(e), type: "text" }], isError: true }
                }
            },
        )

    const getNode = async (uuid: string) => (await api.json<Single<NodeRecord>>(path("nodes", uuid))).data

    const getLineage = async (uuid: string) => {
        const nodes: NodeRecord[] = []
        let next: number | string | undefined
        do {
            const list: List<NodeRecord> = await api.json(path("nodes", uuid, "lineage"), { page: next })
            nodes.push(...list.items)
            next = list.next
        } while (next !== undefined)
        return nodes.map(node => ({ name: summarizeNode(node).names[0], uuid: node.uuid }))
    }

    /** A submission may refer to a node, to a merged node, or to an external taxon that may not be linked yet. */
    const findSubmissionNode = async ({ identifier }: Submission): Promise<NodeRecord | null> => {
        if (!identifier) {
            return null
        }
        if (identifier.startsWith(NODE_PREFIX)) {
            const node = await orNull(getNode(identifier.slice(NODE_PREFIX.length)))
            if (node) {
                return node
            }
        }
        const nodes = await api.json<Record<string, NodeRecord>>("nodes/resolve", { identifier })
        return Object.values(nodes)[0] ?? null
    }

    const getFileRoute = (value: Target) =>
        value.type === "image" ? path("images", value.uuid, "file") : path("submissions", value.hash, "file")

    const draw = async (value: Target, size: number) => await render(await api.file(getFileRoute(value)), size)

    const describeRendering = ({ file, notes }: Rendering) => ({ file, ...(notes.length ? { notes } : null) })

    register(
        "get_status",
        "Checks that the curation API is running, and tells whether its data is `live` or a `local` sample.",
        {},
        async () => [text(await api.json("status"))],
    )

    register(
        "read_guide",
        "Reads PhyloPic's guide to a kind of curation. Read the one for your task before starting.",
        { topic: z.enum(GUIDES) },
        async ({ topic }) => [
            { text: await readFile(new URL(`./guide/${topic}.md`, import.meta.url), "utf8"), type: "text" },
        ],
    )

    register(
        "list_submissions",
        "Lists submissions awaiting the curator's review. A page may have few or no items and still have a `next` page.",
        {
            page: z.string().optional().describe("From `next` in the previous page. Omit for the first page."),
            status: z
                .enum(["submitted", "incomplete"])
                .default("submitted")
                .describe("`incomplete` submissions are still being prepared by their contributors."),
        },
        async query => [text(await api.json("submissions", query))],
    )

    register(
        "get_submission",
        "Gets a submission with its contributor and, if its taxon is in the source data, that node and its lineage. A null `node` means that accepting it would create one. If the submission has a `newTaxonName`, `node` and `lineage` are those of the parent that the contributor chose, and accepting it would create a node with that name under it.",
        { hash },
        async ({ hash }) => {
            const { data, fingerprint } = await api.json<Single<Submission>>(path("submissions", hash))
            const [contributor, node] = await Promise.all([
                orNull(api.json<Single<unknown>>(path("contributors", data.contributor))),
                findSubmissionNode(data),
            ])
            return [
                text({
                    contributor: contributor?.data ?? null,
                    fingerprint,
                    lineage: node && (await getLineage(node.uuid)),
                    node: node && summarizeNode(node),
                    submission: data,
                }),
            ]
        },
    )

    register(
        "search_nodes",
        "Finds nodes with a name containing the text. Common names are included. Author names are stored apart from scientific names, so search for one or the other. No results does not mean that the taxon is absent: try synonyms and spelling variants, and search_external_taxa.",
        { page, text: z.string().trim().min(1) },
        async query => [text(summarizeList(await api.json<List<NodeRecord>>("nodes/search", query), summarizeNode))],
    )

    register(
        "search_external_taxa",
        "Searches GBIF (scientific and English common names), NCBI (exact scientific names and synonyms), the Open Tree of Life (scientific names, tolerating misspellings), and the Paleobiology Database (exact scientific names). Each result has the PhyloPic node that it is linked to, or null. `accepted` is the name that the database prefers. Databases in `unavailable` could not be searched.",
        { text: z.string().trim().min(2) },
        async query => {
            const { items, unavailable } = await api.json<ExternalSearch>("taxa/search", query)
            return [
                text({
                    items: items.map(({ node, ...item }) => ({ ...item, node: node && summarizeNode(node) })),
                    unavailable,
                }),
            ]
        },
        true,
    )

    register(
        "get_external_lineage",
        "Gets the lineage of a taxon in GBIF, NCBI, the Open Tree of Life, or the Paleobiology Database, leafward to rootward, with the PhyloPic node that each ancestor is linked to, or null. `accepted` is present if that database considers it a synonym.",
        { identifier: z.string().min(1).describe("Such as `gbif.org/species/212` or `ncbi.nlm.nih.gov/taxid/9696`.") },
        async query => {
            const { accepted, items } = await api.json<ExternalLineage>("taxa/lineage", query)
            return [
                text({
                    accepted,
                    items: items.map(({ node, ...item }) => ({ ...item, node: node && summarizeNode(node) })),
                }),
            ]
        },
        true,
    )

    register(
        "resolve_identifiers",
        "Finds the nodes linked to external taxa, such as `gbif.org/species/212`, `ncbi.nlm.nih.gov/taxid/9696`, `opentreeoflife.org/taxonomy/81461`, or `paleobiodb.org/txn/52775`. Those in `unlinked` have no node.",
        { identifiers: z.array(z.string().min(1)).min(1).max(50) },
        async ({ identifiers }) => {
            const found = await api.json<Record<string, NodeRecord>>("nodes/resolve", { identifier: identifiers })
            return [
                text({
                    nodes: Object.fromEntries(Object.entries(found).map(([key, node]) => [key, summarizeNode(node)])),
                    unlinked: identifiers.filter(identifier => !Object.hasOwn(found, identifier)),
                }),
            ]
        },
    )

    register(
        "get_node",
        "Gets a node: its names (the first is canonical) in detail, its lineage (leafward to rootward, starting with itself), and the first page each of its children and external links.",
        { uuid: z.string().uuid() },
        async ({ uuid }) => {
            const [record, lineage, children, externals] = await Promise.all([
                api.json<Single<NodeRecord>>(path("nodes", uuid)),
                getLineage(uuid),
                api.json<List<NodeRecord>>(path("nodes", uuid, "children")),
                api.json<List<External>>(path("nodes", uuid, "externals")),
            ])
            return [text({ ...record, children: summarizeList(children, summarizeNode), externals, lineage })]
        },
    )

    register(
        "list_node_children",
        "Lists the immediate children of a node. For later pages than get_node returns.",
        { page, uuid: z.string().uuid() },
        async ({ page, uuid }) => [
            text(
                summarizeList(
                    await api.json<List<NodeRecord>>(path("nodes", uuid, "children"), { page }),
                    summarizeNode,
                ),
            ),
        ],
    )

    register(
        "list_node_externals",
        "Lists the links from a node to external databases. For later pages than get_node returns.",
        { page, uuid: z.string().uuid() },
        async ({ page, uuid }) => [text(await api.json(path("nodes", uuid, "externals"), { page }))],
    )

    register(
        "get_node_illustration",
        "Tells how a node is illustrated, for choosing the general node of an image: how many images it and its clade have, the general nodes of its existing images, and the smallest supertaxon with images from outside its clade.",
        { uuid: z.string().uuid() },
        async ({ uuid }) => {
            const { closestIllustratedAncestor, generalNodes, ...counts } = await api.json<Illustration>(
                path("nodes", uuid, "illustration"),
            )
            return [
                text({
                    ...counts,
                    closestIllustratedAncestor: closestIllustratedAncestor && {
                        ...closestIllustratedAncestor,
                        node: summarizeNode(closestIllustratedAncestor.node),
                    },
                    generalNodes: generalNodes.map(({ images, node }) => ({
                        images,
                        node: node && summarizeNode(node),
                    })),
                }),
            ]
        },
    )

    register(
        "list_node_images",
        "Lists the images of a node, most recently modified first.",
        {
            page,
            role: z
                .enum(["specific", "general", "clade"])
                .default("specific")
                .describe("`clade` includes images whose specific node is a descendant."),
            uuid: z.string().uuid(),
        },
        async ({ uuid, ...query }) => [text(await api.json(path("nodes", uuid, "images"), query))],
    )

    register(
        "get_image",
        "Gets the record of an accepted image, with its specific and general nodes and its contributor.",
        { uuid: z.string().uuid() },
        async ({ uuid }) => {
            const { data, fingerprint } = await api.json<Single<ImageRecord>>(path("images", uuid))
            const [contributor, specific, general] = await Promise.all([
                orNull(api.json<Single<unknown>>(path("contributors", data.contributor))),
                orNull(getNode(data.specific)),
                data.general ? orNull(getNode(data.general)) : null,
            ])
            return [
                text({
                    contributor: contributor?.data ?? null,
                    fingerprint,
                    general: general && summarizeNode(general),
                    image: data,
                    specific: specific && summarizeNode(specific),
                }),
            ]
        },
    )

    register(
        "view_silhouette",
        "Shows the picture of a submission or accepted image, as uploaded, on a plain background, with the size of its file.",
        {
            size: z.number().int().min(128).max(1536).default(768).describe("Longest side, in pixels."),
            target,
        },
        async ({ size, target }) => {
            const rendering = await draw(target, size)
            return [text({ ...target, ...describeRendering(rendering) }), picture(rendering.png)]
        },
    )

    /** If the taxon of a submission has no node yet, this is its closest supertaxon that does. */
    const findComparisonNode = async (subject: Target): Promise<{ exact: boolean; node?: string }> => {
        if (subject.type === "image") {
            const { data } = await api.json<Single<ImageRecord>>(path("images", subject.uuid))
            return { exact: true, node: data.specific }
        }
        const { data } = await api.json<Single<Submission>>(path("submissions", subject.hash))
        const node = await findSubmissionNode(data)
        if (node) {
            return { exact: !data.newTaxonName, node: node.uuid }
        }
        if (!data.identifier || data.identifier.startsWith(NODE_PREFIX)) {
            return { exact: false }
        }
        // The external database may be unavailable, which should not prevent showing the submission.
        const lineage = await api
            .json<List<Readonly<{ node: NodeRecord | null }>>>("taxa/lineage", { identifier: data.identifier })
            .catch((e: unknown) => {
                if (e instanceof APIError) {
                    return null
                }
                throw e
            })
        return { exact: false, node: lineage?.items.find(item => item.node)?.node?.uuid }
    }

    /** Closest relatives first: the same taxon, then its descendants, then its closest illustrated supertaxon. */
    const findComparisons = async (subject: Target, count: number) => {
        const { exact, node } = await findComparisonNode(subject)
        if (!node) {
            return { found: [], total: 0 }
        }
        const { cladeImages, closestIllustratedAncestor } = await api.json<Illustration>(
            path("nodes", node, "illustration"),
        )
        const found = new Map<string, string>()
        for (const [uuid, role, relation] of [
            [node, "specific", exact ? "same specific node" : "closest supertaxon in the source data"],
            [
                node,
                "clade",
                exact ? "descendant of the specific node" : "within the closest supertaxon in the source data",
            ],
            [closestIllustratedAncestor?.node.uuid, "clade", "closest illustrated supertaxon"],
        ] as const) {
            let next: number | string | undefined
            while (uuid && found.size < count) {
                const list: List<ImageRecord> = await api.json(path("nodes", uuid, "images"), { page: next, role })
                for (const image of list.items) {
                    if (image.uuid !== (subject.type === "image" ? subject.uuid : null) && !found.has(image.uuid)) {
                        found.set(image.uuid, relation)
                    }
                }
                next = list.next
                if (next === undefined) {
                    break
                }
            }
        }
        return {
            found: [...found].slice(0, count).map(([uuid, relation]) => ({ relation, type: "image" as const, uuid })),
            total: (closestIllustratedAncestor?.cladeImages ?? cladeImages) - (subject.type === "image" ? 1 : 0),
        }
    }

    /** Shows a silhouette and others in one numbered picture, with how closely each matches the first. */
    const showComparisons = async (
        subject: Target,
        others: readonly (Target & Readonly<Record<string, unknown>>)[],
        details: Readonly<Record<string, unknown>>,
    ) => {
        const items = [subject, ...others]
        if (items.length === 1) {
            const rendering = await draw(subject, 768)
            return [
                text({ items: [{ number: 1, ...subject, ...describeRendering(rendering) }], ...details }),
                picture(rendering.png),
            ]
        }
        const tileSize = items.length <= 4 ? 480 : 320
        // One unreadable file should not hide the rest.
        const results = await mapConcurrently(items, 4, async item => {
            try {
                const file = await api.file(getFileRoute(item))
                return { outline: await trace(file), rendering: await render(file, tileSize) }
            } catch (e) {
                if (e instanceof APIError && ![404, 422].includes(e.status)) {
                    throw e
                }
                return { error: getMessage(e), outline: null, rendering: null }
            }
        })
        const subjectOutline = results[0].outline
        return [
            text({
                items: items.map((item, index) => {
                    const { error, outline, rendering } = results[index]
                    return {
                        number: index + 1,
                        ...item,
                        ...(index && outline && subjectOutline
                            ? { outlineMatch: matchOutlines(subjectOutline, outline) }
                            : null),
                        ...(rendering ? describeRendering(rendering) : { error }),
                    }
                }),
                ...details,
            }),
            picture(
                await arrange(
                    results.map(({ rendering }) => rendering),
                    tileSize,
                ),
            ),
        ]
    }

    register(
        "compare_silhouettes",
        `Shows a submission or image (number 1) beside others in one numbered picture, all at the same size, and measures how closely the outline of each matches it. outlineMatch.percent ignores position, size, rotation, mirroring, color, and slight differences at the edges. Copies score 99 or more. outlineMatch.interiorDifference tells how much the markings inside differ: images with different patterns are not duplicates, even if their outlines match. By default, the others are existing images of the same taxon, then of its descendants, then of its closest illustrated supertaxon. If the taxon has no node yet, its closest supertaxon that has one is used instead. To see more, list them with list_node_images and pass their UUIDs, up to ${MAX_TILES - 1} at a time.`,
        {
            others: z
                .array(z.string().uuid())
                .min(1)
                .max(MAX_TILES - 1)
                .optional()
                .describe("UUIDs of the images to compare with."),
            subject: target,
        },
        async ({ others, subject }) => {
            const comparisons = others
                ? { found: others.map(uuid => ({ type: "image" as const, uuid })), total: others.length }
                : await findComparisons(subject, MAX_TILES - 1)
            return await showComparisons(subject, comparisons.found, {
                notShown: Math.max(0, comparisons.total - comparisons.found.length),
                ...(comparisons.found.length
                    ? null
                    : {
                          note: "There are no existing images to compare with, or neither the taxon nor any supertaxon of it could be found in the source data.",
                      }),
            })
        },
    )

    register(
        "find_similar_silhouettes",
        "Searches all existing images, of any taxon, for those whose outlines most closely match a submission or image, to find copies. Shows them with it in one numbered picture, closest first, with the same measurements as compare_silhouettes. Includes unlisted images. If `notSearched` is not 0, some images have not been indexed yet, so copies may be missed. `unreadable` counts images whose files are missing, blank, or damaged.",
        {
            count: z
                .number()
                .int()
                .min(1)
                .max(MAX_TILES - 1)
                .default(5)
                .describe("How many of the closest matches to show."),
            subject: target,
        },
        async ({ count, subject }) => {
            const outline = await trace(await api.file(getFileRoute(subject)))
            if (!outline) {
                throw new Error("The image appears to be blank, so there is no outline to search for.")
            }
            const notSearched = await index.update(15_000)
            const { considered, unreadable, uuids } = await index.search(
                describeOutline(outline),
                SHORTLIST,
                subject.type === "image" ? subject.uuid : undefined,
            )
            const matches = await mapConcurrently(uuids, 8, async uuid => {
                const other = await orNull(api.file(path("images", uuid, "file")).then(trace))
                return { uuid, percent: other ? matchOutlines(outline, other).percent : 0 }
            })
            const closest = matches.sort((a, b) => b.percent - a.percent).slice(0, count)
            const others = await Promise.all(
                closest.map(async ({ uuid }) => {
                    const { data } = await api.json<Single<ImageRecord>>(path("images", uuid))
                    const { attribution, created, license, specific, unlisted } = data
                    const node = await orNull(getNode(specific))
                    return {
                        type: "image" as const,
                        uuid,
                        attribution,
                        created,
                        license,
                        specific: node && summarizeNode(node).names[0],
                        unlisted,
                    }
                }),
            )
            return await showComparisons(subject, others, {
                notSearched,
                searched: considered,
                unreadable,
                ...(notSearched
                    ? {
                          note: "Some images are not in the index yet. Ask the curator to run `yarn index-silhouettes` in apps/curate, then search again.",
                      }
                    : null),
            })
        },
    )

    register(
        "get_contributor",
        "Gets a contributor, and the first page each of their accepted images and pending submissions. Email addresses are never included.",
        { uuid: z.string().uuid() },
        async ({ uuid }) => {
            const [contributor, images, submissions] = await Promise.all([
                api.json<Single<unknown>>(path("contributors", uuid)),
                api.json(path("contributors", uuid, "images")),
                api.json(path("contributors", uuid, "submissions")),
            ])
            return [text({ ...contributor, images, submissions })]
        },
    )

    register(
        "list_operations",
        "Lists past curation operations, newest first, with their reasons.",
        {
            page,
            target: z
                .string()
                .optional()
                .describe("UUID or hash of a record, to list only operations that affected it."),
        },
        async query => [text(await api.json("operations", query))],
    )

    register(
        "get_operation",
        "Gets a past curation operation, with each affected record before and after.",
        { id: z.string().min(1) },
        async ({ id }) => [text(await api.json(path("operations", id)))],
    )

    return server
}
