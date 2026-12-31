import type { External, Image, Node } from "@phylopic/source-models"
import {
    type Authority,
    isUUIDv4,
    type Namespace,
    type Nomen,
    normalizeNomina,
    normalizeUUID,
    type ObjectID,
    stringifyNomen,
    stringifyNormalized,
    type UUID,
    ValidationError,
} from "@phylopic/utils"
import type { ClientBase } from "pg"
import type { Listable } from "../interfaces"
import type { PGClientProvider } from "../interfaces/PGClientProvider"
import type { SourceClient } from "../interfaces/SourceClient"
import { ExternalClient } from "./ExternalClient"
import { CladeImagesClient } from "./CladeImagesClient"
import { ImagesClient } from "./ImagesClient"
import { NodeExternalsClient } from "./NodeExternalsClient"
import { NodeLineageClient } from "./NodeLineageClient"
import { NODE_FIELDS } from "./pg/constants/NODE_FIELDS"
import { NODE_TABLE } from "./pg/constants/NODE_TABLE"
import { normalizeNode } from "./pg/normalization/normalizeNode"
import { PGLister } from "./pg/PGLister"
import { PGPatcher } from "./pg/PGPatcher"
import { transact } from "./pg/transact"

export class NodeClient extends PGPatcher<Node & { uuid: UUID }> implements ReturnType<SourceClient["node"]> {
    constructor(
        protected provider: PGClientProvider,
        protected uuid: UUID,
    ) {
        if (!isUUIDv4(uuid)) {
            throw new Error("Invalid UUID.")
        }
        super(provider, NODE_TABLE, [{ column: "uuid", type: "uuid", value: uuid }], NODE_FIELDS, normalizeNode)
        this.externals = new NodeExternalsClient(provider, uuid)
        this.children = new PGLister<Node & { uuid: UUID }, number>(
            this.provider,
            NODE_TABLE,
            64,
            NODE_FIELDS,
            normalizeNode,
            "uuid",
            [{ column: "parent_uuid", type: "uuid", value: uuid }],
        )
        this.images = {
            clade: new CladeImagesClient(provider, uuid),
            general: new ImagesClient(provider, [{ column: "general_uuid", type: "uuid", value: uuid }]),
            specific: new ImagesClient(provider, [{ column: "specific_uuid", type: "uuid", value: uuid }]),
        }
        this.lineage = new NodeLineageClient(provider, uuid)
    }
    async absorb(suppressedUUID: UUID) {
        if (!isUUIDv4(suppressedUUID)) {
            throw new Error("Not a valid UUID.")
        }
        suppressedUUID = normalizeUUID(suppressedUUID)
        if (this.uuid === suppressedUUID) {
            return
        }
        await transact(this.provider, async pgClient => {
            await lockTree(pgClient)
            const suppressedClient = new NodeClient(this.provider, suppressedUUID)
            const conserved = await this.get()
            const suppressed = await suppressedClient.get()
            const now = new Date().toISOString()
            await this.patch({
                modified: now,
                names: normalizeNomina([...conserved.names, ...suppressed.names]),
                // If the suppressed node is an ancestor, take its place, or its children would form a cycle.
                ...((await isInLineage(pgClient, suppressedUUID, this.uuid)) ? { parent: suppressed.parent } : null),
            })
            for (const query of [
                "UPDATE image SET specific_uuid=$1::uuid, modified=$3::timestamp without time zone WHERE specific_uuid=$2::uuid AND disabled=0::bit",
                "UPDATE image SET general_uuid=$1::uuid, modified=$3::timestamp without time zone WHERE general_uuid=$2::uuid AND disabled=0::bit",
                "UPDATE node SET parent_uuid=$1::uuid, modified=$3::timestamp without time zone WHERE parent_uuid=$2::uuid AND disabled=0::bit",
            ]) {
                await pgClient.query(query, [this.uuid, suppressedUUID, now])
            }
            await pgClient.query(
                "UPDATE external SET node_uuid=$1::uuid WHERE node_uuid=$2::uuid AND disabled=0::bit",
                [this.uuid, suppressedUUID],
            )
            await new ExternalClient(this.provider, "phylopic.org", "nodes", suppressedUUID).put({
                authority: "phylopic.org",
                namespace: "nodes",
                node: this.uuid,
                objectID: suppressedUUID,
                title: stringifyNomen(suppressed.names[0]),
            })
            await suppressedClient.delete()
        })
    }
    readonly children: Listable<Node & { uuid: UUID }, number>
    readonly externals: Listable<
        External & { authority: Authority; namespace: Namespace; objectID: ObjectID },
        number
    > & {
        namespace: (
            authority: Authority,
            namespace: Namespace,
        ) => Listable<External & { authority: Authority; namespace: Namespace; objectID: ObjectID }, number>
    }
    readonly lineage: Listable<Node & { uuid: UUID }, number>
    readonly images: Readonly<Record<"clade" | "general" | "specific", Listable<Image & { uuid: UUID }, number>>>
    async patch(value: Partial<Node & { uuid: UUID }>) {
        await this.withValidParent(value.parent, () => super.patch(value))
    }
    async put(value: Node & { uuid: UUID }) {
        await this.withValidParent(value.parent, () => super.put(value))
    }
    async split(
        newUUID: UUID,
        newNames: readonly Nomen[],
        newExternals: readonly Readonly<{ authority: string; namespace: string; objectID: string }>[],
        { children = [], images = [] }: Readonly<{ children?: readonly UUID[]; images?: readonly UUID[] }> = {},
    ): Promise<void> {
        if (!isUUIDv4(newUUID)) {
            throw new Error("Not a valid UUID.")
        }
        if (newNames.length === 0) {
            throw fail("newNames", "Can't split without at least one name for the new node.")
        }
        newUUID = normalizeUUID(newUUID)
        if (this.uuid === newUUID) {
            return
        }
        await transact(this.provider, async pgClient => {
            await lockTree(pgClient)
            const oldNode = await this.get()
            const newNamesJSON = newNames.map(name => stringifyNormalized(name))
            const oldNames = oldNode.names.filter(oldName => !newNamesJSON.includes(stringifyNormalized(oldName)))
            if (oldNames.length === 0) {
                throw fail("newNames", "Can't split without leaving at least one name for the original node.")
            }
            const now = new Date().toISOString()
            await new NodeClient(this.provider, newUUID).put({
                created: now,
                modified: now,
                names: normalizeNomina(newNames),
                parent: oldNode.parent,
                uuid: newUUID,
            })
            await this.patch({ modified: now, names: normalizeNomina(oldNames) })
            for (const { authority, namespace, objectID } of newExternals) {
                const { rowCount } = await pgClient.query(
                    'UPDATE external SET node_uuid=$1::uuid WHERE node_uuid=$2::uuid AND authority=$3::character varying AND "namespace"=$4::character varying AND object_id=$5::character varying AND disabled=0::bit',
                    [newUUID, this.uuid, authority, namespace, objectID],
                )
                if (rowCount !== 1) {
                    throw fail("newExternals", `Not linked to this node: ${authority}/${namespace}/${objectID}.`)
                }
            }
            for (const [field, table, column, uuids] of [
                ["children", "node", "parent_uuid", children],
                ["images", "image", "specific_uuid", images],
            ] as const) {
                for (const uuid of uuids) {
                    const { rowCount } = await pgClient.query(
                        `UPDATE ${table} SET ${column}=$1::uuid, modified=$2::timestamp without time zone WHERE ${column}=$3::uuid AND "uuid"=$4::uuid AND disabled=0::bit`,
                        [newUUID, now, this.uuid, uuid],
                    )
                    if (rowCount !== 1) {
                        throw fail(field, `Not directly assigned to this node: ${uuid}.`)
                    }
                }
            }
        })
    }
    private async withValidParent(parent: UUID | null | undefined, write: () => Promise<void>) {
        if (!parent) {
            return await write()
        }
        await transact(this.provider, async pgClient => {
            // Two moves that are each valid can form a cycle together, so only one may happen at a time.
            await lockTree(pgClient)
            if (await isInLineage(pgClient, this.uuid, parent)) {
                throw fail("parent", "A node cannot be placed under itself or its own descendant.")
            }
            await write()
        })
    }
}

const fail = (field: string, message: string) => new ValidationError([{ field, message }], message)

const lockTree = async (client: ClientBase) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('phylopic-source.node'))")
}

/** Includes the node itself. Deleted nodes count, since they may be restored. */
const isInLineage = async (client: ClientBase, ancestor: UUID, uuid: UUID) => {
    const { rowCount } = await client.query(
        `
        WITH RECURSIVE predecessors AS (
            SELECT "uuid",parent_uuid FROM node WHERE "uuid"=$1::uuid
            UNION
            SELECT n."uuid",n.parent_uuid FROM node n INNER JOIN predecessors suc ON suc.parent_uuid=n."uuid"
        )
        SELECT 1 FROM predecessors WHERE "uuid"=$2::uuid`,
        [uuid, ancestor],
    )
    return (rowCount ?? 0) > 0
}
