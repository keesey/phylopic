import type { Contributor, External, Image, JWT, Node, Submission } from "@phylopic/source-models"
import type { Authority, EmailAddress, Hash, Identifier, Namespace, Nomen, ObjectID, UUID } from "@phylopic/utils"
import type { Deletable } from "./Deletable"
import type { Editable } from "./Editable"
import type { ImageFile } from "./ImageFile"
import type { Listable } from "./Listable"
import type { Patchable } from "./Patchable"
import type { S3Entry } from "./S3Entry"

export type SourceClient = Readonly<{
    authEmails: Listable<S3Entry<EmailAddress>, string>
    authToken(emailAddress: EmailAddress): Editable<JWT>
    contributor(uuid: UUID): Patchable<Contributor> & {
        images: Listable<Image & { uuid: UUID }, number>
        submissions: Listable<Submission & { Key: string }, string>
    }
    contributors: Listable<Contributor & { uuid: UUID }, number> & {
        byEmail(email: EmailAddress): Patchable<Contributor>
    }
    copySubmissionToSourceImage(hash: Hash, uuid: UUID): Promise<void>
    external(
        authority: Authority,
        namespace: Namespace,
        objectID: ObjectID,
    ): Editable<External & { authority: Authority; namespace: Namespace; objectID: ObjectID }>
    externalAuthorities: Listable<Authority, number>
    externalNamespaces(authority: Authority): Listable<Namespace, number>
    externals(
        authority: Authority,
        namespace: Namespace,
    ): Listable<External & { authority: Authority; namespace: Namespace; objectID: ObjectID }, number>
    image(uuid: UUID): Patchable<Image & { uuid: UUID }> & {
        file: Editable<ImageFile>
    }
    images: Listable<Image & { uuid: UUID }, number> & {
        /** Images whose general node is not in the lineage of their specific node. These prevent publishing. */
        misgeneralized(): Promise<readonly UUID[]>
    }
    node(uuid: UUID): Patchable<Node & { uuid: UUID }> & {
        absorb(suppressedUUID: UUID): Promise<void>
        children: Listable<Node & { uuid: UUID }, number>
        externals: Listable<External & { authority: Authority; namespace: Namespace; objectID: ObjectID }, number> & {
            namespace: (
                authority: Authority,
                namespace: Namespace,
            ) => Listable<External & { authority: Authority; namespace: Namespace; objectID: ObjectID }, number>
        }
        /** `clade` includes images of descendants. */
        images: Readonly<Record<"clade" | "general" | "specific", Listable<Image & { uuid: UUID }, number>>>
        lineage: Listable<Node & { uuid: UUID }, number>
        split(
            newUUID: UUID,
            newNames: readonly Nomen[],
            newExternals: ReadonlyArray<Readonly<{ authority: Authority; namespace: Namespace; objectID: ObjectID }>>,
            moved?: Readonly<{ children?: readonly UUID[]; images?: readonly UUID[] }>,
        ): Promise<void>
    }
    nodes: Listable<Node & { uuid: UUID }, number> & {
        resolve(
            externals: ReadonlyArray<Readonly<{ authority: Authority; namespace: Namespace; objectID: ObjectID }>>,
        ): Promise<Record<Identifier, Node & { uuid: UUID }>>
        search(text: string): Listable<Node & { uuid: UUID }, number>
    }
    root: Patchable<Node & { uuid: UUID }>
    sourceImage(uuid: UUID): Editable<ImageFile>
    sourceImages: Listable<S3Entry<UUID>, string>
    submission(hash: Hash): Patchable<Submission> & { file: Deletable<ImageFile> }
    submissions: Listable<S3Entry<Hash>, string>
}>
