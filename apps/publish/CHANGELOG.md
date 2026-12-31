# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

### Deprecated

### Fixed

- Sanitizing scripts skip SVGs that would be left blank, with a warning.
- `deployWww` no longer passes `--yes` to `vercel redeploy`, which rejects it.
- README: recover from a failed `www` redeploy manually, not by running `yarn release` again.

### Removed

### Security

## [1.19.1] - 2026-12-31

### Security

- Upgraded `axios` to `1.22.0`.
- Upgraded `probe-image-size` to `7.5.0`.
- Upgraded `dompurify` to `3.5.3` (via `@phylopic/utils`).

## [1.19.0] - 2026-11-19

### Changed

- Log each entities table while deleting build-scoped rows during make and release cleanup, so a slow database step is visible after S3 prefix removal.
- `yarn release`: deploy `www` before entities database cleanup (no longer interleaved with long-running deletes).

### Fixed

- `yarn insert`: await PostgreSQL client shutdown in `finally` before exit.
- `deployWww`: resolve production redeploy target from Vercel CLI 59 list JSON (`url` / `originalDeploymentId` when `uid` is absent) and list only `READY` deployments.

## [1.18.1] - 2026-11-02

### Fixed

- `deployWww` passes `--project` only to `vercel env add`; `vercel list` and `vercel redeploy` take the project name positionally or infer it from the deployment id.

## [1.18.0] - 2026-11-01

### Fixed

- Reject fully transparent generated rasters and thumbnails before moving them to the local image mirror; propagate validation failures through background workers to stop publication.

## [1.17.0] - 2026-10-11

### Added

- Each image folder on `images.phylopic.org` has a `derivatives.json` listing its raster, social, and thumbnail PNGs. `yarn process` writes it for rebuilt images and prunes unlisted derivative PNGs from the publish mirror; `yarn insert` builds image entity JSON from it ([#88](https://github.com/keesey/phylopic/issues/88)).
- `yarn backfill:derivatives [--write]` writes `derivatives.json` for existing images whose derivative filenames are consistent, leaving inconsistent ones to be reprocessed.

### Changed

- `preprocess.sh` queues images without a `derivatives.json` for reprocessing, including raster-sourced images. Run `yarn backfill:derivatives --write` once before the first `yarn make` so only inconsistent images are reprocessed.
- Image entity JSON lists social and thumbnail files from `derivatives.json` instead of hardcoded sizes; `yarn insert` fails if an image has no manifest or doesn't have exactly one social image.

### Fixed

- Image entity JSON no longer advertises orphan derivative PNGs that remained on S3 (and were copied back into the publish mirror by `yarn download`) after an image was reprocessed ([#88](https://github.com/keesey/phylopic/issues/88)).
- `yarn insert` reports a missing image folder in the publish mirror separately from a missing `derivatives.json`.
- Image `href`s are joined with POSIX separators regardless of the host OS.

### Removed

- `preprocess.sh` no longer tries to remove mirror folders for images without a source file. The loop never matched any folder, and making it match would delete live images whose source files are missing from `source-images.phylopic.org`.

### Security

- Upgraded `probe-image-size` from 7.3.0 to 7.4.0.

## [1.16.1] - 2026-10-02

### Fixed

- `yarn release` waits for each API Lambda configuration update to finish before invalidating the API cache, so CloudFront can't cache a redirect to the previous build (the API now caches build redirects at CloudFront for a day).

## [1.16.0] - 2026-10-01

### Added

- `yarn backup:source`: `pg_dump` of `phylopic-source` to `source-backup.phylopic.org` (`dumps/` and `monthly/`), with a check that the dump contains table data.

### Changed

- `yarn make` and `yarn make:data` run `yarn backup:source` first, so every publish starts with a fresh source backup. Requires `pg_dump` and `pg_restore` on the path.

## [1.15.2] - 2026-09-22

### Fixed

- PBDB autolink imports `package.json` with a JSON import attribute so `yarn autolink pbdb` runs on Node 24.

## [1.15.1] - 2026-09-14

### Changed

- `yarn release` redeploys the latest production `www` deployment via `vercel redeploy` instead of
  `vercel deploy --prod` (Git-connected; avoids the CLI’s 10 MB upload limit in this monorepo).
- `yarn release` sets one Vercel `NEXT_PUBLIC_BUILD` for production, preview, and development in a
  single `vercel env add` call.
- `deployWww` defaults `--project` to `phylopic-www` and only passes `--scope` when `VERCEL_SCOPE`
  is set (omit for personal Vercel accounts).

### Fixed

- `yarn release` prints failure details to stdout so errors are visible when stderr is redirected
  to `release-error.log`.

### Security

- `deployWww` omits the Vercel token from thrown error messages.

## [1.15.0] - 2026-09-13

### Added

- `yarn release` sets Vercel `NEXT_PUBLIC_BUILD` on all environments and deploys `www`.
- `yarn release` writes `NEXT_PUBLIC_BUILD` to `apps/www/.env.local`.

### Changed

- `yarn release` deploys `www` via the Vercel CLI instead of calling `POST /api/revalidate`.
- On API cache invalidation failure, `yarn release` still updates `apps/www/.env.local`, sets Vercel
  `NEXT_PUBLIC_BUILD`, and deploys `www`, but exits with an error afterward.

### Removed

- `yarn revalidate`, `revalidate.ts`, and required `REVALIDATE_TOKEN` / `WWW_URL`.

## [1.14.0] - 2026-09-12

### Added

- Publish writes unfiltered lists with no embeds to `{build}/lists/` during `yarn insert`.
- Entity JSON is staged under `.s3/entities.phylopic.org/{build}/` during insert and uploaded with `aws s3 sync` (`yarn upload:entities`).
- `yarn verify:entities` checks sampled entity JSON, `namespaces.json`, and unfiltered list index totals against Postgres.

### Changed

- `EntityS3Writer` stages entity, list, and static JSON locally instead of uploading via the SDK during insert.
- `putEntities` (previously `insertEntities`) stages list and namespace JSON in parallel with the Postgres transaction; entity JSON writes are scheduled immediately and flushed after commit.
- Upgraded `@phylopic/s3-entities` to `1.0.0`.

### Fixed

- `yarn upload:entities` streams AWS CLI output instead of buffering it, avoiding `maxBuffer` errors on large syncs.

### Removed

- Staging `{build}/lineages/` and `{build}/resolve/` during insert.
- Resolve checks from `yarn verify:entities`.

## [1.13.0] - 2026-08-28

### Changed

- Publish writes `{build}/namespaces.json` to S3 during `yarn insert`.
- Publish writes `{build}/resolve/{authority}/{namespace}/{objectID}.json` for each external ID during `yarn insert`.
- `yarn verify:entities` checks `namespaces.json` and sampled resolve objects against Postgres.

## [1.12.15] - 2026-08-19

### Changed

- Upgraded `@phylopic/source-client` to `1.4.7`.
- Upgraded `@phylopic/utils-aws` to `1.1.3`.

## [1.12.14] - 2026-08-12

### Changed

- Upgraded `@phylopic/utils-aws` to `1.1.2`; `@aws-sdk/client-s3` peer dependency now `^3.1093.0`.
- Upgraded `@phylopic/api-models` to `1.4.1`.
- Upgraded `@phylopic/source-client` to `1.4.6`.
- Upgraded `@phylopic/source-models` to `1.1.4`.
- Upgraded `@phylopic/utils` to `1.2.4`.

### Security

- Confine publish filesystem helpers to the app root.

## [1.12.13] - 2026-08-11

### Changed

- Upgraded `@phylopic/source-client` to `1.4.5`.

## [1.12.12] - 2026-08-11

### Changed

- Upgraded `@phylopic/api-models` to `1.4.0`.

### Removed

- `Image._links["twitter:image"]` from published image JSON (use `http://ogp.me/ns#image` instead).

## [1.12.11] - 2026-08-10

### Added

- `AWS_PROFILE=phylopic-publish` on publish `package.json` scripts that call AWS.

## [1.12.10] - 2026-08-10

### Security

- Upgraded `@phylopic/source-client` to `1.4.3`.

## [1.12.9] - 2026-08-10

### Fixed

- Preprocess SVG sanitization strips corrupted Adobe Illustrator CDATA prefixes (`]&gt;`, etc.)
  that caused `yarn make` insert failures on a small set of legacy source files.

## [1.12.8] - 2026-08-10

### Changed

- `SourceClient` uses the default AWS credential chain when `S3_*` is omitted, so
  `AWS_PROFILE=phylopic-publish` covers the full `yarn make` pipeline.

### Security

- Documented scoped `phylopic-publish` IAM profile (`aws/policies/phylopic-publish.json`) in
  place of the administrator CLI profile for release.

## [1.12.7] - 2026-08-10

### Security

- Revalidation script sends `POST /api/revalidate` with an `Authorization: Bearer` header and requires `REVALIDATE_TOKEN` at startup.

## [1.12.6] - 2026-08-09

### Security

- Upgraded `@phylopic/api-models` to `1.3.7`.
- Upgraded `@phylopic/source-models` to `1.1.3`.
- Upgraded `@phylopic/source-client` to `1.4.2`.
- Upgraded `@phylopic/utils` to `1.2.2`.
- Upgraded `@phylopic/utils-aws` to `1.0.7`.
- Upgraded `eslint-config-phylopic` to `1.0.6`.

## [1.12.5] - 2026-08-09

### Changed

- Upgraded `@phylopic/utils/svg` to `1.2.1`.

## [1.12.4] - 2026-08-09

### Changed

- Upgraded `@phylopic/source-client` to `1.4.0`.

## [1.12.3] - 2026-08-09

### Changed

- Upgraded `@phylopic/source-client` to `1.3.5`.

## [1.12.2] - 2026-08-09

### Changed

- Upgraded `@phylopic/api-models` to `1.3.6`.

## [1.12.1] - 2026-08-09

### Changed

- Upgraded to Node.js 24.

## [1.12.0] - 2026-08-08

### Added

- Entity JSON dual-write to S3 (`entities.phylopic.org`) during `yarn insert`, mirroring Postgres `json` columns for contributors, images, and nodes.
- S3 build cleanup on insert (abort recovery) and release (drop old builds).
- `yarn verify:entities <build>` to spot-check Postgres vs. S3 parity.

## [1.11.3] - 2026-08-08

### Fixed

- Revalidation script now reads `REVALIDATE_TOKEN`, matching `apps/www` and this project's `.env`. It previously read the unset name `REVALIDATE_KEY` and sent an empty secret.

## [1.11.2] - 2026-07-26

### Added

- `User-Agent` header identifying PhyloPic in requests to the _Paleobiology Database_ (`paleobiodb.org`) API.

## [1.11.1] - 2026-07-22

### Changed

- Minor upgrades for `pg` and `probe-image-size`.

### Removed

- Extraneous `path` and `readline` packages (shims for Node.js built-in modules).

### Security

- Minor upgrade for `axios`.
- Minor upgrade for AWS clients, fixing `fast-xml-parser` vulnerabilities.

## [1.11.0] - 2026-04-13

### Added

- Dry run option for `insert` script.

## [1.10.0] - 2026-03-31

### Added

- Exponential retries for autolink calls to external APIs (`429` and `5xx` errors).

### Changed

- Adjusted NCBI autolink bottleneck to avoid `429` errors.

## [1.9.2] - 2026-02-01

### Fixed

- Catching errors for GBIF autolinker so that entire process is not stopped for one failed request.

## [1.9.1] - 2026-01-05

### Changed

- Minor upgrade for AWS clients.

## [1.9.0] - 2025-09-30

### Added

- Throttling requests for `ncbi` autolinker.

## [1.8.0] - 2025-09-25

### Added

- Autolinker (`ncbi`) for NCBI taxon IDs.

## [1.7.3] - 2025-05-10

### Added

- Instead of just checking if an image needs to be updating by comparing the source image against the published source image, also checking if the raster, social, and thumbnail images exist.

### Changed

- Dividing image processing into up to 216 tasks instead of 16.

## [1.7.2] - 2025-01-03

### Added

- Optional `unlisted` property for API `Image` model.

## [1.7.1] - 2025-01-02

### Fixed

- Not using unlisted images as direct node images.

## [1.7.0] - 2025-01-02

### Added

- Handling for unlisted images and contributors.

## [1.6.2] - 2025-01-02

### Fixed

- Helpful console messages weren't showing up.

## [1.6.1] - 2024-11-25

### Changed

- More helpful console messages for `autolink`.

## [1.6.0] - 2024-11-04

### Added

- A new step in the `release` script to invalidate the CloudFront distribution for the API.

### Changed

- Upgraded AWS SDKs.

## [1.5.0] - 2024-04-15

### Added

- New script: `normalize`.

### Changed

- Updates to name normalization.

## [1.4.3] - 2024-04-14

### Changed

- Upgraded `simple-digraph` to `1.1.0`.
- More informative error message on `insert` tasks when a cycle is encountered.

## [1.4.2] - 2024-04-13

### Fixed

- Working around an incompatibility between Node.js 20 and `ts-node`.

## [1.4.1] - 2024-04-13 [YANKED]

### Changed

- Upgrades:
    - Node.js 20.
    - All dependencies.
- Switched from `mocha` to `vitest`.

## [1.4.0] - 2023-12-18

### Added

- Sanitization of `vectorFile` images (re-vectorized from largest raster).

## [1.3.1] - 2023-05-14

### Added

- Upgraded to TypeScript 5.0.4.

## [1.3.0] - 2023-05-02

### Added

- Autolinking for GBIF.

## [1.2.0] - 2023-03-24

### Added

- Inserting `modified` and `modified_file` for `image` entities.
- Including `modified` and `modifiedFile` in `image` JSON.

## [1.1.0] - 2023-03-21

### Changed

- Including titles with most links in entities.

## [1.0.0] - 2023-02-12
