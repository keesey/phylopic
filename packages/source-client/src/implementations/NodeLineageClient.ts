import type { Node } from "@phylopic/source-models"
import type { UUID } from "@phylopic/utils"
import type { Listable } from "../interfaces"
import type { PGClientProvider } from "../interfaces/PGClientProvider"
import { NODE_FIELDS } from "./pg/constants/NODE_FIELDS"
import { getFields } from "./pg/fields/getFields"
import { normalizeNode } from "./pg/normalization/normalizeNode"

const LINEAGE_PAGE_SIZE = 64

/** Tracks the path so that a cycle in the data ends the search instead of repeating forever. */
const LINEAGE_CTE = `
    WITH RECURSIVE predecessors AS (
        SELECT "uuid",parent_uuid,0 AS lineage_index,ARRAY["uuid"] AS path
            FROM node
            WHERE "uuid"=$1::uuid AND disabled=0::bit
        UNION ALL
        SELECT n."uuid",n.parent_uuid,suc.lineage_index + 1,suc.path || n."uuid"
            FROM node n
            INNER JOIN predecessors suc ON suc.parent_uuid=n."uuid"
            WHERE n."uuid"<>ALL(suc.path)
    )`

export class NodeLineageClient implements Listable<Node & { uuid: UUID }, number> {
    constructor(
        protected provider: PGClientProvider,
        protected uuid: UUID,
    ) {}
    async page(index = 0) {
        const client = await this.provider.getPG()
        const result = await client.query<Node & { uuid: UUID }>(
            `${LINEAGE_CTE}
            SELECT ${getFields(NODE_FIELDS)} FROM node
                INNER JOIN (SELECT "uuid" AS lineage_uuid,lineage_index FROM predecessors) lineage ON lineage_uuid="uuid"
                ORDER BY lineage_index
                OFFSET $2::bigint LIMIT $3::bigint
        `,
            [this.uuid, index * LINEAGE_PAGE_SIZE, LINEAGE_PAGE_SIZE + 1],
        )
        return {
            items: result.rows.slice(0, LINEAGE_PAGE_SIZE).map(normalizeNode),
            next: (result.rowCount ?? 0) > LINEAGE_PAGE_SIZE ? index + 1 : undefined,
        }
    }
    async totalItems() {
        const client = await this.provider.getPG()
        const result = await client.query<{ total: string }>(
            `${LINEAGE_CTE} SELECT COUNT("uuid") AS total FROM predecessors`,
            [this.uuid],
        )
        return Number(result.rows[0].total)
    }
    async totalPages() {
        return Math.ceil((await this.totalItems()) / LINEAGE_PAGE_SIZE)
    }
}
