import type { Image } from "@phylopic/source-models"
import type { UUID } from "@phylopic/utils"
import type { PGClientProvider } from "../interfaces/PGClientProvider"
import type { SourceClient } from "../interfaces/SourceClient"
import { IMAGE_FIELDS } from "./pg/constants/IMAGE_FIELDS"
import { IMAGE_TABLE } from "./pg/constants/IMAGE_TABLE"
import type { IDField } from "./pg/fields/IDField"
import { normalizeImage } from "./pg/normalization/normalizeImage"
import { PGLister } from "./pg/PGLister"

type IImagesClient = SourceClient["images"]

export class ImagesClient extends PGLister<Image, { uuid: UUID }> implements IImagesClient {
    constructor(
        protected readonly provider: PGClientProvider,
        protected readonly where: readonly IDField[] = [],
    ) {
        super(provider, IMAGE_TABLE, 32, IMAGE_FIELDS, normalizeImage, 'modified DESC,created DESC,"uuid"', where)
    }
    async misgeneralized() {
        const client = await this.provider.getPG()
        const { rows } = await client.query<{ uuid: UUID }>(`
            WITH RECURSIVE walk AS (
                SELECT i."uuid" AS image_uuid,i.general_uuid,n."uuid",n.parent_uuid,ARRAY[n."uuid"] AS path
                    FROM image i
                    INNER JOIN node n ON n."uuid"=i.specific_uuid
                    WHERE i.disabled=0::bit AND i.general_uuid IS NOT NULL
                UNION ALL
                SELECT w.image_uuid,w.general_uuid,n."uuid",n.parent_uuid,w.path || n."uuid"
                    FROM walk w
                    INNER JOIN node n ON n."uuid"=w.parent_uuid
                    WHERE w."uuid"<>w.general_uuid AND n."uuid"<>ALL(w.path)
            )
            SELECT "uuid" FROM image WHERE disabled=0::bit AND general_uuid IS NOT NULL
                EXCEPT SELECT image_uuid FROM walk WHERE "uuid"=general_uuid`)
        return rows.map(({ uuid }) => uuid)
    }
}
