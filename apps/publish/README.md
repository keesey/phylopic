# PhyloPic: Publisher

Publishing scripts for _[PhyloPic](https://www.phylopic.org)_ builds.

## Setting up

See instructions in the [_PhyloPic_ project `README`](../../README.md) for setting up the monorepo project.

### Prerequisites

Make sure you have the following installed on your system and reachable via the system path:

- [AWS CLI](https://aws.amazon.com/cli/) (v2.4.20 or higher)
- [Image Magick](https://imagemagick.org/script/download.php) (v7.1 or higher)
- [Inkscape](https://inkscape.org/release/inkscape-1.1.2/) (v1.1 or higher)
- [Node.js](https://nodejs.org/en/download/) (v24 or higher)
- [PostgreSQL client tools](https://www.postgresql.org/download/) (`pg_dump`, `pg_restore`; same
  major version as RDS or newer, e.g. `brew install libpq`)
- [potrace](http://potrace.sourceforge.net/#downloading) (v1.16 or higher)
- [Vercel CLI](https://vercel.com/docs/cli) (for `yarn release` www deploys)
- [Yarn](https://classic.yarnpkg.com/lang/en/docs/install) (v1.22 or higher)

### Environment variables

These live in `.env` in the root of this project, loaded by `import "dotenv/config"` at the top of
each entry script (`backupSource.ts`, `insert.ts`, `release.ts`, `autolink.ts`, `normalize.ts`, `coverage.ts`,
`uploadEntitiesCli.ts`, `verifyEntitiesS3.ts`).

This project uses **one operator credential** for all AWS calls in `yarn make`. **`AWS_PROFILE`
is set to `phylopic-publish`** on the relevant `package.json` scripts (see
[`aws/README.md`](../../aws/README.md)).

Legacy: `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_REGION` in `.env` still work for
`SourceClient` if set; omit them when using `AWS_PROFILE` only.

#### Required

| Variable                         | Purpose                                                                | How it is read |
| -------------------------------- | ---------------------------------------------------------------------- | -------------- |
| `API_CLOUDFRONT_DISTRIBUTION_ID` | Distribution to invalidate after a build, so the API serves fresh data | `process.env`  |
| `ENTITIES_BUCKET`                | S3 bucket for entity JSON (`entities.phylopic.org`; default if unset)  | `process.env`  |
| `PGHOST`                         | Postgres host                                                          | `process.env`  |
| `PGPASSWORD`                     | Postgres password                                                      | `process.env`  |
| `PGUSER`                         | Postgres login role (`phylopic_publish`)                               | `process.env`  |
| `VERCEL_TOKEN`                   | [Personal access token](https://vercel.com/account/tokens) for `yarn release` (use **Full Account** scope; team- or project-only tokens fail CLI auth with “User not found”) | `process.env`  |

#### Optional (legacy S3 keys)

| Variable               | Purpose                                                          | How it is read |
| ---------------------- | ---------------------------------------------------------------- | -------------- |
| `S3_ACCESS_KEY_ID`     | Explicit keys for `@phylopic/source-client` (else `AWS_PROFILE`) | `process.env`  |
| `S3_SECRET_ACCESS_KEY` | Same                                                             | `process.env`  |
| `S3_REGION`            | Region for that client (else `AWS_REGION`)                       | `process.env`  |

#### Optional

| Variable            | Purpose                                                 | How it is read |
| ------------------- | ------------------------------------------------------- | -------------- |
| `EOL_API_KEY`       | [Encyclopedia of Life](https://eol.org) API key         | `process.env`  |
| `NCBI_API_KEY`      | NCBI API key, for higher rate limits during autolinking | `process.env`  |
| `PGPORT`            | Postgres port (default `5432`)                          | `process.env`  |
| `VERCEL_PROJECT_ID` | Vercel project name or id (default `phylopic-www`)      | `process.env`  |
| `VERCEL_SCOPE`      | Vercel **team** slug only (omit for personal accounts)  | `process.env`  |

#### Resolved from the AWS credential chain (required for `yarn make`)

These are read by the AWS CLI and SDK clients. Configure the **`phylopic-publish`** profile
in `~/.aws/credentials` — see [`aws/README.md`](../../aws/README.md).

| Variable                                                          | Used by                                                                        | Purpose                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| `AWS_PROFILE`                                                     | `aws s3 sync`, SSM, Lambda, CloudFront, and `SourceClient` when `S3_*` omitted | Set to `phylopic-publish` in `package.json` scripts |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | the same                                                                       | Credentials, if not from profile                    |
| `AWS_REGION`, `AWS_DEFAULT_REGION`                                | the same                                                                       | Region (`us-west-2`)                                |

#### Notes

**`AWS_PROFILE=phylopic-publish` on publish scripts.** Do not override with the administrator profile.
The scoped IAM user [`phylopic-publish`](../../aws/policies/phylopic-publish.json) replaces
`AdministratorAccess` for the release pipeline. `Lambda UpdateFunctionConfiguration` on the two
API functions remains the highest-risk grant in that policy; it is operator-only, same as before,
but no longer account-wide.

**`PG*` here is explicit, unlike in `contribute` and `edit`.** `src/source/SourceClient.ts` passes
host, port, user, and password to `ClientProvider` directly, and hardcodes the database name, so
`PGDATABASE` is not consulted.

## Running scripts

### PNG validation

Newly generated rasters and thumbnails must contain at least one nontransparent pixel.
The check shares the existing ImageMagick dimensions lookup. A failed check stops
`yarn process`, so `yarn make` does not proceed to metadata insertion or image upload.
See [PNG validation](PNG-VALIDATION.md) for failure recovery, tests, and benchmarks.

### Release a new build

This builds and releases a new website build from files in the `source-images.phylopic.org`
bucket and data in the `phylopic-source` database.

```sh
yarn make
```

`yarn make` runs, in order:

1. `yarn backup:source` — dump `phylopic-source` to `source-backup.phylopic.org` (see
   [Back up source data](#back-up-source-data))
2. `yarn download` — sync source images and source data from S3
3. `yarn process` — rasterize/vectorize new silhouettes (`process.sh`)
4. `concurrently` — `yarn insert` (Postgres + entity JSON staging/upload) and
   `yarn upload:images` (sync processed images to `images.phylopic.org` without `--delete`, so
   prior-build objects remain during cutover)
5. `yarn release` — bump SSM build parameters, update API Lambdas, invalidate API CloudFront, set
   `NEXT_PUBLIC_BUILD` on Vercel (production, preview, and development), redeploy the latest
   production `www` deployment (Git-connected; no local source upload), and update
   `apps/www/.env.local`
6. `yarn sync:images` — final image sync with `--delete` (S3 matches the local publish mirror)

Each image folder in the publish mirror has a `derivatives.json` listing its raster, social, and
thumbnail PNGs. `yarn process` writes it for every image it rebuilds, then deletes any derivative PNG
in the mirror that its image's manifest doesn't list. `yarn insert` builds image entity JSON from
these manifests, never from a folder scan, so orphans that `upload:images` leaves on S3 during
cutover (and that `yarn download` copies back into the mirror) are never advertised, and the final
`yarn sync:images` removes them from S3.

`preprocess.sh` queues any image without a `derivatives.json` for reprocessing. To add manifests to
existing images without reprocessing them all, run a one-time backfill after `yarn download`:

```sh
yarn backfill:derivatives          # dry run: report images with inconsistent derivative files
yarn backfill:derivatives --write  # write derivatives.json for every consistent image
yarn upload:images                 # push the manifests, or the next `yarn download` deletes them
```

The backfill checks the `{width}x{height}.png` filenames: the raster variants must share one aspect
ratio and have the long sides `process` produces, and there must be one social image and the three
thumbnails. Images that fail get no manifest, so the next `yarn make` reprocesses only those.

If API cache invalidation fails, `yarn release` still updates `apps/www/.env.local`, sets
`NEXT_PUBLIC_BUILD` on Vercel, and deploys `www`, but exits with an error afterward so the
failure is not silent.

If `vercel env add` succeeds but the production redeploy fails, Vercel project env may be ahead of
the live site. Do **not** run `yarn release` again: it would increment the build number to one that has
no entities, and then delete the entities of the current build. Redeploy manually, then run the final
image sync:

```sh
cd apps/www
vercel list phylopic-www --environment production --json --limit 1
vercel redeploy <deployment-id>
cd ../publish
yarn sync # only if the release was part of `yarn make`
```

Entities from older builds are left in place until the next successful release removes them.

Do not use `vercel deploy --prod` from this monorepo; the CLI upload exceeds Vercel’s 10 MB request
limit. Production deploys go through Git (`@phylopic/www/prod`); release only triggers a rebuild of
the latest production deployment so `NEXT_PUBLIC_BUILD` is picked up.

For a data-only release (no image download/process/upload):

```sh
yarn make:data
```

(`yarn backup:source && yarn insert && yarn release`)

### Back up source data

```sh
yarn backup:source
```

Runs `pg_dump --format=custom` of `phylopic-source` with the `PG*` variables above, checks that the
dump contains table data, and uploads it to `source-backup.phylopic.org` (`us-east-1`) twice:
`dumps/phylopic-source-{timestamp}.dump` (kept 90 days) and `monthly/phylopic-source-{YYYY-MM}.dump`
(overwritten within the month, kept 365 days). A failure stops `yarn make` before anything is
published. `phylopic-publish` can write to the bucket but not read or delete; restore steps are in
[`aws/BACKUP.md`](../../aws/BACKUP.md).

Run it on its own after significant editorial work if a publish is not due; RDS point-in-time
recovery only covers the last day.

### Entity JSON on S3

During `yarn insert`, `putEntities` writes to Postgres and stages JSON locally under
`.s3/entities.phylopic.org/{build}/`:

- `{build}/{contributors|images|nodes}/{uuid}.json` — entity documents
- `{build}/namespaces.json` — authorized external namespaces
- `{build}/lists/{contributors|nodes|images}/index.json` and `pages/{page}.json` — unfiltered
  list metadata and link pages (no embedded items)

Lineage and resolve JSON are **not** staged; the API serves those from Postgres.

Staging uses roughly **250–350 MB** for a full build at current scale. When the Postgres
transaction commits, `insert.ts` uploads the staged prefix to `s3://entities.phylopic.org/{build}/`
via `aws s3 sync` (SSE + immutable cache headers). Re-run `yarn upload:entities [build]` if that
upload fails without re-running insert.

Optional: raise CLI upload concurrency, e.g.
`aws configure set default.s3.max_concurrent_requests 100`.

Pass `--dry-run` to `yarn insert` to exercise staging and SQL without committing Postgres changes
or uploading to S3.

### Verify entity JSON on S3

After `yarn insert`, spot-check that S3 matches Postgres for a build:

```sh
yarn verify:entities 547
```

Checks:

- Random sample of `contributor`, `image`, and `node` rows (`json` column vs S3 object)
- `namespaces.json` vs `node_external` aggregate
- Unfiltered list `index.json` totals for contributors, nodes, and images

Optional: set `VERIFY_SAMPLE_SIZE` (default `20`) to control how many random entities per table
are checked.

### Autolink externals

These commands will pull data from external APIs and try to match them to nodes in the `phylopic-source` database.

```sh
yarn autolink eol
yarn autolink gbif
yarn autolink ncbi
yarn autolink otol
yarn autolink pbdb
```

They can also be run serially in a single command:

```sh
yarn autolink eol gbif ncbi otol pbdb
```

### Normalize names

Node names should be normalized already, but to ensure nothing got missed, they can all be normalized by running:

```sh
yarn normalize
```

### Report silhouette coverage

This command will report coverage statistics for nodes (number of silhouettes per number of terminal nodes, as reported by the _[Open Tree of Life](https://opentreeoflife.github.io/)_).

```sh
yarn coverage <UUID> <UUID> ...
```
