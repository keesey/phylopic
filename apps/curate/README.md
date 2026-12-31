# _PhyloPic_ Curation API

This [Next.js](https://nextjs.org/) application is an API for managing data for [_PhyloPic_](https://www.phylopic.org): submissions, taxonomy, and images. It is meant to be used by AI agents, through the [MCP server](#mcp-server) included here, under a curator's direction. It has no web pages.

It is intended to replace the [Editing webapp](../edit).

This app is only meant to be run locally. It is not hosted online.

## Getting started

See instructions in the [_PhyloPic_ project `README`](../../README.md) for setting up the monorepo project.

### Running with sample data

```sh
yarn dev:local
```

This starts the API on port `3005` with a disposable database and storage, and deletes them on exit. It cannot reach live data, and it needs no `.env.local`. The token is `local`, unless `CURATE_API_TOKEN` is set.

It requires the [PostgreSQL](https://www.postgresql.org/download/) server, not only its client tools. If it is not found, set `PG_BIN_DIR` to the directory that contains `postgres` and `initdb`.

### Running with live data

```sh
yarn dev
```

This requires a `.env.local` file. Copy [`.env.example`](./.env.example), which explains each variable, and fill in the values:

```sh
cp -n .env.example .env.local
```

Both scripts set `TZ=UTC`. Timestamps in the source database have no time zone, so they would be misread in any other.

Database and storage values in `.env.local` take precedence over the shell, which may have `PG*` variables exported for [`publish`](../publish).

## MCP server

The [Model Context Protocol](https://modelcontextprotocol.io) server in [`mcp`](./mcp) gives agents access to the API. For now it can only read. It sends nothing but `GET` requests, and only to this machine.

Claude Code finds it through [`.mcp.json`](../../.mcp.json) when opened in the root of the monorepo, and asks before using it for the first time. Start the API separately, with `yarn dev` or `yarn dev:local`. Other clients can run `node apps/curate/mcp/stdio.mts`. There is no build step.

It takes these from the environment, if set:

| Variable           | Default                                                                       |
| ------------------ | ----------------------------------------------------------------------------- |
| `CURATE_API_TOKEN` | The value in `.env.local`, or else `local`, which is the token of `dev:local` |
| `CURATE_API_URL`   | `http://127.0.0.1:3005`                                                       |

If `.env.local` has a token, start sample data with the same one: `CURATE_API_TOKEN=… yarn dev:local`.

| Tool                                                    | Purpose                                                                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `get_status`                                            | Whether the API is running, with live or sample data                                                                         |
| `read_guide`                                            | The [guide for agents](./mcp/guide), by topic                                                                                |
| `list_submissions`, `get_submission`                    | The review queue, and a submission with its contributor, node, and lineage                                                   |
| `view_silhouette`                                       | A picture of a submission or image                                                                                           |
| `compare_silhouettes`                                   | A picture of a submission or image beside existing images of the same or related taxa, with how closely each outline matches |
| `find_similar_silhouettes`                              | The images, of any taxon, whose outlines most closely match a submission or image                                            |
| `search_nodes`, `resolve_identifiers`                   | Nodes by name or external identifier                                                                                         |
| `search_external_taxa`, `get_external_lineage`          | Taxa in GBIF, NCBI, the Open Tree of Life, and the Paleobiology Database, with the nodes linked to them                      |
| `get_node`, `list_node_children`, `list_node_externals` | A node with its lineage, children, and external links                                                                        |
| `get_node_illustration`                                 | General nodes in use for a node's images, and its smallest supertaxon with other images                                      |
| `list_node_images`, `get_image`                         | Images of a node or clade, and an image's details                                                                            |
| `get_contributor`                                       | A contributor, with images and pending submissions, but not their email address                                              |
| `list_operations`, `get_operation`                      | The operation log                                                                                                            |

**Agents do not review submissions.** They give information and recommendations to a human reviewer, who approves or rejects each one, and has the final say on its nodes and other details.

Agents are told to read the guide before each kind of task. It covers [submissions](./mcp/guide/submissions.md), [choosing nodes](./mcp/guide/nodes.md), [taxonomic revisions](./mcp/guide/taxonomy.md), and [maintenance](./mcp/guide/maintenance.md). To change how agents make decisions, edit those files; no restart is needed.

Viewing BMP files requires [ImageMagick](https://imagemagick.org), which [`publish`](../publish) also needs.

### Finding copies

`find_similar_silhouettes` searches a list of short descriptions of every image's outline, in `.silhouette-index`, and then compares the closest ones exactly. Build the list once, with the API running:

```sh
yarn index-silhouettes
```

This takes several minutes, and may be stopped and resumed. After that, each search adds new images, and those whose files were replaced through this API. To start over, such as after replacing files by other means, delete the directory and build the list again.

## Authentication

Every route under `/api` requires the header `Authorization: Bearer {CURATE_API_TOKEN}`. This is enforced in [`middleware.ts`](./middleware.ts), so new routes are covered automatically. If no token is configured, all requests are denied.

## Reading

Lists return `{ items, next }`. To get the next page, send `next` as `page`. Single records return `{ data, fingerprint }`.

| Route (under `/api`)                                                  | Returns                                                                                        |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `status`                                                              | Whether the database and storage are reachable, and are `live` or `local`                      |
| `submissions`                                                         | Submissions, optionally with a `status` of `submitted` or `incomplete`                         |
| `submissions/{hash}`, `submissions/{hash}/file`                       | A submission, and its image file                                                               |
| `images`, `images/{uuid}`, `images/{uuid}/file`                       | Images, and their source files                                                                 |
| `images/uuids`                                                        | The UUIDs of all images, in one list                                                           |
| `nodes`, `nodes/{uuid}`                                               | Nodes                                                                                          |
| `nodes/search?text=`                                                  | Nodes with matching names                                                                      |
| `nodes/resolve?identifier=`                                           | Nodes linked to external identifiers (may be repeated)                                         |
| `taxa/search?text=`                                                   | Matches in external databases, with linked nodes, and any databases that could not be searched |
| `taxa/lineage?identifier=`                                            | A taxon\'s lineage in an external database, with linked nodes                                  |
| `nodes/{uuid}/children`, `…/externals`, `…/lineage`                   | A node's children, external links, and lineage                                                 |
| `nodes/{uuid}/images?role=`                                           | Images with the node as their `specific` (default) or `general` node, or in its `clade`        |
| `nodes/{uuid}/illustration`                                           | How a node is illustrated, for choosing a general node                                         |
| `externals`, `externals/{authority}`, `…/{namespace}`, `…/{objectID}` | External links                                                                                 |
| `contributors`, `contributors/{uuid}`, `…/images`, `…/submissions`    | Contributors, without their email addresses                                                    |
| `fundraiser?campaign=`                                                | A fundraiser campaign                                                                          |
| `operations?target=`, `operations/{id}`                               | The [operation log](#operation-log)                                                            |

## Writing

Every write takes a JSON body, which may include:

- `reason`: why the change is being made. Required, except for a dry run.
- `sources`: a list of references that support it.
- `dryRun`: if `true`, returns what would change, without changing anything.
- `fingerprint`: from the last read of the record. Required wherever a record is changed. If the record has changed since, the write is refused with status `409` and the current record.

| Route (under `/api`)                           | Method          | Other fields                               | Effect                                                                                          |
| ---------------------------------------------- | --------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `submissions/{hash}`                           | `PATCH`         | `data`                                     | Edits a submission                                                                              |
| `submissions/{hash}/accept`                    | `POST`          | `general`, `unlisted`                      | Creates an image, and any nodes it needs                                                        |
| `submissions/{hash}/reject`                    | `POST`          | `email: { subject, body }`                 | Removes a submission, and notifies the contributor if `email` is given                          |
| `images/{uuid}`                                | `PATCH`         | `data`                                     | Edits an image. A new `specific` node clears `general` unless it is given                       |
| `images/{uuid}`                                | `DELETE`        |                                            | Deletes an image                                                                                |
| `images/{uuid}/restore`                        | `POST`          |                                            | Restores a deleted image                                                                        |
| `images/{uuid}/file`                           | `PUT`           | `data` (base64), `type`                    | Replaces a source file                                                                          |
| `nodes`                                        | `POST`          | `names`, `parent`                          | Creates a node                                                                                  |
| `nodes/import`                                 | `POST`          | `identifier`                               | Finds or creates the node for a GBIF, NCBI, Open Tree of Life, or PBDB taxon. Refuses a synonym |
| `nodes/{uuid}`                                 | `PATCH`         | `data: { names, parent }`                  | Edits a node                                                                                    |
| `nodes/{uuid}`                                 | `DELETE`        |                                            | Deletes a node that nothing refers to                                                           |
| `nodes/{uuid}/merge`                           | `POST`          | `suppressed`, `suppressedFingerprint`      | Merges the `suppressed` node into this one                                                      |
| `nodes/{uuid}/split`                           | `POST`          | `names`, `children`, `externals`, `images` | Moves these into a new node with the same parent                                                |
| `nodes/{uuid}/restore`                         | `POST`          |                                            | Restores a deleted node by itself                                                               |
| `externals/{authority}/{namespace}/{objectID}` | `PUT`, `DELETE` | `node`, `title`                            | Sets or deletes an external link                                                                |
| `contributors/{uuid}`                          | `PATCH`         | `data: { name, showEmailAddress }`         | Edits a contributor                                                                             |
| `contributors/{uuid}/email`                    | `POST`          | `subject`, `body`                          | Emails a contributor, without affecting submissions. Fails if the email is not sent             |
| `fundraiser`                                   | `PATCH`         | `campaign`, `goalCents`, `manualCents`     | Edits a fundraiser campaign                                                                     |
| `operations/{id}/undo`                         | `POST`          |                                            | Undoes an operation                                                                             |

Names may be plain text, such as `Homo sapiens Linnaeus 1758`. The first one is canonical.

Writes happen one at a time, even if several instances of this app are running. A write is refused if it would create a cycle, leave a record referring to a deleted node, or put an image's general node outside the lineage of its specific node, since those would prevent [publishing](../publish).

Nothing is public until the next build is published.

## Operation log

Every write is recorded in `CURATE_LOG_DIR`, with its reason, its sources, and each affected record before and after. There is one file per day, with a JSON object on each line. Entries are written before the change takes effect, so an entry with the status `prepared` means that the app stopped partway.

Undoing an operation restores each record that has not changed since, and lists the others as `skipped`. Accepting or rejecting a submission, replacing a file, sending email, and editing the fundraiser cannot be undone this way.

The log is not backed up. Keep a copy if you need its history.

## Testing

```sh
yarn test
yarn typecheck
```

Tests for reading and writing source data are in [`@phylopic/source-client`](../../packages/source-client).

## Authors

- **T. Michael Keesey** - [keesey](https://github.com/keesey)

## License

This project is licensed under the [MIT License](../../LICENSE).
