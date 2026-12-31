import type { UUID } from "@phylopic/utils"
import type { PGClientProvider } from "../interfaces/PGClientProvider"
import { ImagesClient } from "./ImagesClient"

/** Images whose specific node is the given node or any of its descendants. */
export class CladeImagesClient extends ImagesClient {
    constructor(
        provider: PGClientProvider,
        protected readonly uuid: UUID,
    ) {
        super(provider)
    }
    protected whereClause(startIndex: number) {
        // `UNION` discards nodes already found, so a cycle in the data ends the search.
        return ` specific_uuid IN (
            WITH RECURSIVE clade AS (
                SELECT $${startIndex}::uuid AS "uuid"
                UNION
                SELECT n."uuid" FROM node n INNER JOIN clade c ON n.parent_uuid=c."uuid" WHERE n.disabled=0::bit
            )
            SELECT "uuid" FROM clade
        ) AND`
    }
    protected whereValues(): string[] {
        return [this.uuid]
    }
}
