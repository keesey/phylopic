# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

### Deprecated

### Fixed

### Removed

### Security

## [2.0.84] - 2026-12-31

### Fixed

- `@phylopic/contribute` `2.6.2`: declare the `axios` dependency.

### Removed

- Root `resolutions` pin for `serialize-javascript`, which nothing depends on anymore.

### Security

- `@phylopic/api` `2.16.1`: upgraded `serverless` to `4.50.0` and `serverless-offline` to `14.9.3`, which upgrades `undici` to `6.29.2` and removes `glob` 10 and `cron-parser`.
- `@phylopic/client-components` `1.0.4`, `@phylopic/contribute` `2.6.2`, `@phylopic/edit` `1.10.9`, `@phylopic/publish` `1.19.1`, `@phylopic/www` `2.18.6`: upgraded `axios` to `1.22.0`.
- `@phylopic/publish` `1.19.1`: upgraded `probe-image-size` to `7.5.0`.
- `@phylopic/contribute` `2.6.2`, `@phylopic/edit` `1.10.9`, `@phylopic/publish` `1.19.1`: upgraded `dompurify` to `3.5.3`.
- `@phylopic/www` `2.18.6`: upgraded `ua-parser-js` to `0.7.42`.
- Upgraded `vite` to `8.4.6` (CVE-2026-140097) for packages that use `vitest`.
- Root `resolutions` pin `postcss@8.5.32` (was `8.5.26`), `nanoid@3.3.20` (was `3.3.18`), `fast-uri@3.1.9` (was `3.1.5`), `js-yaml@4.3.3` (was `4.3.2`), `esbuild@0.28.2`, and `zod@4.6.7`.
- Upgraded `vitest` to `4.1.12` and `5.1.2`, and `@typescript-eslint` packages to `8.79.0`, which upgrades `minimatch` to `11.0.33`.
- Upgraded other transitive dependencies: `cross-spawn` to `7.1.2`, `postcss-selector-parser` to `7.2.1`, `semver` to `6.3.2` and `7.8.6`, and `ws` to `7.5.16` and `8.23.4`.

## [2.0.83] - 2026-11-28

### Security

- `@phylopic/client-components` `1.0.3`, `@phylopic/edit` `1.10.8`, `@phylopic/ui` `1.8.2`, `@phylopic/www` `2.18.5`: Next.js security patch.

## [2.0.82] - 2026-11-28

### Fixed

- `@phylopic/contribute` `2.6.0`: magic links require a click to redeem, so email link scanners no longer consume them.

### Security

- `@phylopic/contribute` `2.6.0`: Next.js security patch.

## [2.0.81] - 2026-11-19

### Changed

- `@phylopic/publish` `1.19.0`: log each entities table during build-scoped deletes; `yarn release` deploys `www` before entities database cleanup.

### Fixed

- `@phylopic/publish` `1.19.0`: `yarn insert` awaits PostgreSQL client shutdown; `deployWww` supports Vercel CLI 59 deployment list JSON and `READY` deployments only.

## [2.0.80] - 2026-11-02

### Fixed

- `@phylopic/publish` `1.18.1`: `deployWww` passes `--project` only to `vercel env add`; `vercel list` and
  `vercel redeploy` take the project name positionally or infer it from the deployment id.

### Security

- `@phylopic/www` `2.18.4`, `@phylopic/contribute` `2.5.3`, and `@phylopic/edit` `1.10.7`: patch bumps for Next.js
  `15.5.28`.

## [2.0.79] - 2026-11-01

### Changed

- `@phylopic/publish` `1.18.0`: reject fully transparent generated rasters and thumbnails before they reach the local
  image mirror; validation failures stop background workers instead of continuing publication.

## [2.0.78] - 2026-10-11

### Changed

- `@phylopic/publish` `1.17.0`: image entity JSON is built from a per-image `derivatives.json`, so stale derivative
  PNGs left on `images.phylopic.org` after reprocessing are no longer advertised and are removed by the final image
  sync ([#88](https://github.com/keesey/phylopic/issues/88)); adds `yarn backfill:derivatives`; upgrades
  `probe-image-size` to 7.4.0.

## [2.0.77] - 2026-10-02

### Changed

- `@phylopic/fundraiser` `1.0.2` and `@phylopic/www` `2.18.3`: hid the fundraiser banner for the October 2026
  campaign. Donations are still recorded, and the May 2027 campaign is unaffected.

## [2.0.76] - 2026-10-02

### Changed

- `eslint-config-phylopic` `1.1.0`: require `type` in imports used only as types.

## [2.0.75] - 2026-10-02

### Changed

- `@phylopic/client-components` `1.0.2`, `@phylopic/www` `2.18.2`, `@phylopic/contribute` `2.5.2`, and
  `@phylopic/edit` `1.10.6`: search sends one PhyloPic API request per external taxon suggestion instead of up to three.
- Removed empty sections from released versions in all changelogs.

## [2.0.74] - 2026-10-02

### Security

- Resolutions for `brace-expansion` `2.1.7`, `js-yaml` `4.3.2`, and `sharp` `0.35.5` (Dependabot: brace-expansion
  denial of service, js-yaml merge-key CPU use, libheif vulnerabilities in sharp).
- `@phylopic/ui` `1.8.1`, `@phylopic/client-components` `1.0.1`, `@phylopic/www` `2.18.1`, `@phylopic/edit` `1.10.5`,
  and `@phylopic/contribute` `2.5.1`: patch bumps for the transitive `sharp` upgrade via Next.js.

## [2.0.73] - 2026-10-02

### Changed

- `@phylopic/api` `2.16.0`: `GET /robots.txt`; build-pinned 404s and build redirects are cached at CloudFront;
  `GET /resolve/{authority}/{namespace}?objectIDs=...` uses one query; `GET /resolve/{authority}/{namespace}/{objectID}`
  without `build` redirects to add it before resolving.
- `@phylopic/publish` `1.16.1`: `yarn release` waits for API Lambda configuration updates before invalidating the API
  cache.

## [2.0.72] - 2026-10-01

### Changed

- `@phylopic/publish` `1.16.0`: `yarn make` and `yarn make:data` start with `yarn backup:source`, a `pg_dump` of
  `phylopic-source` to `source-backup.phylopic.org`.
- `aws` `1.5.0`: long-term database backups are `phylopic-source` dumps only; RDS PITR is 1 day; the AWS Backup plan is
  retired.

## [2.0.71] - 2026-10-01

### Changed

- `@phylopic/www` `2.18.0`: Git deployments limited to `@phylopic/www/prod` (no preview deployments); node, image,
  contributor, and lineage pages render once per build (`revalidate: false`); Vercel Web Analytics removed.
- `@phylopic/contribute` `2.5.0`: Git deployments limited to `@phylopic/contribute/prod` (no preview deployments);
  Vercel Web Analytics removed.

## [2.0.70] - 2026-10-01

### Fixed

- `@phylopic/www` `2.17.3`: Fundraiser PayPal webhook records net donation amounts (gross minus PayPal fee)
  instead of gross.

## [2.0.69] - 2026-09-22

### Fixed

- `@phylopic/publish` `1.15.2`: PBDB autolink imports `package.json` with a JSON import attribute so
  `yarn autolink pbdb` runs on Node 24.

## [2.0.68] - 2026-09-17

### Added

- `@phylopic/client-components` `1.0.0`: client-side UI extracted from `@phylopic/ui` (analytics, search, SWR containers, pagination).

### Changed

- `@phylopic/www` `2.17.2`, `@phylopic/contribute` `2.4.27`, and `@phylopic/edit` `1.10.4`: import client-side UI from `@phylopic/client-components` instead of `@phylopic/ui`; viewport sizing uses `svh`/`svw` where applicable.
- `@phylopic/ui` `1.8.0`: retain server-safe views and image utilities after the client-components split.
- `@phylopic/utils-api` `1.0.16`: move `fetchJSON` into `src/fetch/`; SWR hooks and `BuildContainer` moved to `@phylopic/client-components`.
- `@phylopic/styles` `1.0.2`: table `max-width` uses `svw`.

### Fixed

- `@phylopic/www` `2.17.2`: image usage article static props validate API responses with `fetchResult`.
- `@phylopic/utils-aws` `1.1.5`: `objectExists()` now explicitly checks for 4xx responses.

### Removed

- `@phylopic/api` `2.15.2`, `@phylopic/www` `2.17.2`, `@phylopic/contribute` `2.4.27`, and `@phylopic/edit` `1.10.4`: dead code and stale dependencies after the client-components split.

## [2.0.67] - 2026-09-17

### Changed

- `@phylopic/www` `2.17.1`: distinct favicons and web app manifest.
- `@phylopic/contribute` `2.4.26`: distinct favicons and web app manifest.
- `@phylopic/edit` `1.10.3`: distinct favicons and web app manifest.
- `@phylopic/api` `2.15.1`: distinct favicons and web app manifest for API documentation.

## [2.0.66] - 2026-09-16

### Changed

- `@phylopic/www` `2.17.0`: search `<datalist>` suggestions debounce for 500ms after typing pauses.
- `@phylopic/www` `2.17.0`: search input uses `readOnly`-until-interaction and `type="text"` with search keyboard hints instead of a hidden focus-stealer decoy.

### Fixed

- `@phylopic/www` `2.17.0`: iOS Safari no longer autofocuses the search field on page load.
- `@phylopic/www` `2.17.0`: iOS Safari search typing is no longer disrupted by autocomplete suggestions updating mid-keystroke.

## [2.0.65] - 2026-09-14

### Changed

- `@phylopic/publish` `1.15.1`: `yarn release` redeploys the latest production `www` deployment via
  `vercel redeploy` instead of `vercel deploy --prod`.
- `@phylopic/publish` `1.15.1`: one `vercel env add` sets `NEXT_PUBLIC_BUILD` for production,
  preview, and development.
- `@phylopic/publish` `1.15.1`: `deployWww` defaults `--project` to `phylopic-www` and only passes
  `--scope` when `VERCEL_SCOPE` is set.

### Fixed

- `@phylopic/publish` `1.15.1`: `yarn release` prints failure details to stdout when stderr is
  redirected to `release-error.log`.

### Security

- `@phylopic/publish` `1.15.1`: `deployWww` omits the Vercel token from thrown error messages.

## [2.0.64] - 2026-09-13

### Added

- `@phylopic/www` `2.16.0`: required `NEXT_PUBLIC_BUILD` for static generation and client build
  context.
- `@phylopic/publish` `1.15.0`: `yarn release` sets Vercel `NEXT_PUBLIC_BUILD` on all environments,
  deploys `www`, and writes `apps/www/.env.local`.

### Changed

- `@phylopic/www` `2.16.0`: server-side PhyloPic API calls include `build` to avoid 307 redirect
  round-trips.
- `@phylopic/publish` `1.15.0`: `yarn release` deploys `www` via the Vercel CLI instead of on-demand
  revalidation.
- `@phylopic/publish` `1.15.0`: on API cache invalidation failure, `yarn release` still updates
  `apps/www/.env.local`, sets Vercel `NEXT_PUBLIC_BUILD`, and deploys `www`, but exits with an
  error afterward.

### Removed

- `@phylopic/www` `2.16.0`: `BuildChecker`, `POST /api/revalidate`, `getBuildStaticProps()`, the
  `PageLayout` `build` prop, and server-side `GET /` build lookup.
- `@phylopic/publish` `1.15.0`: `yarn revalidate`, `revalidate.ts`, and required `REVALIDATE_TOKEN` /
  `WWW_URL`.

## [2.0.63] - 2026-09-12

### Added

- `@phylopic/s3-entities` `1.0.0`: S3 object key helpers for entity JSON storage.
- `@phylopic/api` `2.15.0`: precomputed S3 reads for unfiltered `GET /contributors`, `GET /nodes`, and
  `GET /images`.
- `@phylopic/publish` `1.14.0`: writes unfiltered lists with no embeds to `{build}/lists/` during
  `yarn insert`.
- `@phylopic/publish` `1.14.0`: stages entity JSON under `.s3/entities.phylopic.org/{build}/` during insert
  and uploads with `aws s3 sync` (`yarn upload:entities`).
- `@phylopic/publish` `1.14.0`: `yarn verify:entities` checks sampled entity JSON, `namespaces.json`, and
  unfiltered list index totals against Postgres.

### Changed

- `@phylopic/api` `2.15.0`: single-entity JSON is always read from S3.
- `@phylopic/api` `2.15.0`: `GET /namespaces` reads `{build}/namespaces.json` from S3 only (no Postgres
  fallback).
- `@phylopic/api` `2.15.0`: list pagination serves `{build}/lists/{name}/index.json` and `{page}.json` from
  S3 when there are no filters or embeds; filtered lists and `embed_items=true` use Postgres.
- `@phylopic/publish` `1.14.0`: `EntityS3Writer` stages entity, list, and static JSON locally instead of
  uploading via the SDK during insert.
- `@phylopic/publish` `1.14.0`: `putEntities` (previously `insertEntities`) stages list and namespace JSON in
  parallel with the Postgres transaction; entity JSON writes are scheduled immediately and flushed
  after commit.

### Fixed

- `@phylopic/publish` `1.14.0`: `yarn upload:entities` streams AWS CLI output instead of buffering it,
  avoiding `maxBuffer` errors on large syncs.

### Removed

- `@phylopic/api` `2.15.0`: the `ENTITY_JSON_SOURCE` environment variable and runtime source switch.
- `@phylopic/api` `2.15.0`: now-unimplemented `POST` and `OPTIONS` HTTP API events for
  `GET /resolve/{authority}/{namespace}` from `serverless.yml`.
- `@phylopic/publish` `1.14.0`: staging `{build}/lineages/` and `{build}/resolve/` during insert.
- `@phylopic/publish` `1.14.0`: resolve checks from `yarn verify:entities`.

## [2.0.62] - 2026-09-11

### Changed

- `@phylopic/ui` `1.7.18`, `@phylopic/www` `2.15.2`, `@phylopic/contribute` `2.4.25`, and `@phylopic/edit` `1.10.2`: patch bumps for Next.js `15.5.24`.
- `@phylopic/api` `2.14.4`, `@phylopic/api-models` `1.4.2`, `@phylopic/fundraiser` `1.0.1`, `@phylopic/source-client` `1.4.8`, `@phylopic/source-models` `1.1.5`, `@phylopic/utils-aws` `1.1.4`, and `@phylopic/utils` `1.2.5`: patch bumps upgrading `vitest` from `4.1.10` to `5.0.0`.

## [2.0.61] - 2026-09-06

### Changed

- `@phylopic/api` `2.14.3`: `GET /resolve/...` no longer reads precomputed resolve JSON from S3.

### Fixed

- `@phylopic/api` `2.14.3`: reduced `dynamic` and `uploader` Lambda timeouts to 29s for HTTP API compatibility; offline redirects no longer prefix paths with `/prod`.

### Removed

- `@phylopic/api` `2.14.3`: `IS_OFFLINE` environment variable.

## [2.0.60] - 2026-09-02

### Security

- Root `resolutions` pin `sharp@0.35.0` (was `0.34.5`) and `nanoid@3.3.18` (was `3.3.17`) to address high-severity audit findings (libvips CVEs; nanoid infinite loop when size is zero).
- `@phylopic/ui` `1.7.17`, `@phylopic/contribute` `2.4.24`, `@phylopic/www` `2.15.1`, and `@phylopic/edit` `1.10.1`: patch bumps for transitive `sharp` and `nanoid` upgrades via Next.js.

## [2.0.59] - 2026-09-02

### Fixed

- `@phylopic/api` `2.14.2`: `POST /collections` with `Content-Type: application/vnd.phylopic.v2+json` returned `400` after the HTTP API migration; decode base64-encoded request bodies when API Gateway sets `isBase64Encoded`.

## [2.0.58] - 2026-09-01

### Added

- `@phylopic/fundraiser` `1.0.0`: semiannual fundraiser campaign state (Upstash Redis), PayPal IPN
  helpers, and public/editor status types.
- `@phylopic/www` `2.15.0`: semiannual hosting fundraiser banner, public fundraiser API routes, and
  shared PayPal donate URL.
- `@phylopic/edit` `1.10.0`: `FundraiserSection` on the home page to set campaign goal and manual
  offset.

## [2.0.57] - 2026-08-30

### Added

- Backups for `permalinks.phylopic.org` (us-east-1 replica via `seed-replica`, no live versioning).

## [2.0.56] - 2026-08-30

### Added

- Routine backups for `phylopic-source` (RDS) and `source-images.phylopic.org`: enable script, AWS Backup plan, S3 versioning and cross-region replica, restore runbook in `aws/BACKUP.md`.

## [2.0.55] - 2026-08-29

- `@phylopic/edit` `1.9.20`: avoid client-side crash when external search resolves return nodes without `_embedded`.
- `@phylopic/www` `2.14.39`: avoid client-side crash when external search resolves return nodes without `_embedded`.

## [2.0.54] - 2026-08-29

### Fixed

- `@phylopic/api` `2.14.1`: S3 resolve redirects preserve request embed query parameters in the redirect `href`.

### Changed

- `@phylopic/edit` `1.9.20`, `@phylopic/www` `2.14.39`: upgraded `@phylopic/ui` to `1.7.16`.

## [2.0.53] - 2026-08-29

### Fixed

- `@phylopic/contribute` `2.4.23`: avoid client-side crash when assigning PBDB search results for taxa not linked in _PhyloPic_.
- `@phylopic/ui` `1.7.16`: validate PBDB and OTOL resolve responses before storing them in search state.

## [2.0.52] - 2026-08-20

### Fixed

- `@phylopic/www`: strip UTF-8 BOMs from minified CSS so the first rule in each module matches in production.

### Changed

- `@phylopic/www`: production build fails when minified CSS still contains BOMs or split flex-list rules.

## [2.0.51] - 2026-08-20

### Fixed

- `@phylopic/www`: disable cssnano `mergeRules` so production minification does not reset `flex-wrap` on flex lists.

### Changed

- `@phylopic/www`: production build verifies minified CSS keeps `display:flex` and `flex-wrap:wrap` on the same rule per selector.

## [2.0.50] - 2026-08-20

### Fixed

- `@phylopic/www`: use one `NodeListView` variant class per list so production CSS keeps `flex-wrap: wrap`.
- `@phylopic/www`: include serif `font-family` on `NomenView` part classes used alongside `.main`.

## [2.0.49] - 2026-08-19

### Fixed

- `@phylopic/www`: keep `flex-wrap: wrap` on the same `BulletList` class as `inline-flex` so production minification does not drop wrapping.

## [2.0.48] - 2026-08-19

### Changed

- `@phylopic/api`, `@phylopic/contribute`, `@phylopic/edit`, `@phylopic/publish`, and `@phylopic/www`: dependency bumps for `@phylopic/utils-aws` `1.1.3` and `@phylopic/source-client` `1.4.7`.

### Security

- `@phylopic/utils-aws`, `@phylopic/source-client`: explicit AES256 SSE on S3 puts (security audit L6).

## [2.0.47] - 2026-08-19

### Fixed

- `@phylopic/www`: restored horizontal wrapping layout for synonym lists in details.

## [2.0.46] - 2026-08-13

### Changed

- `@phylopic/contribute`: magic-link authorization page shows status-specific error messages for invalid or used links (`404`), expired links (`410`), and server errors (`500`).

### Security

- `@phylopic/www`: rate-limit external proxy API routes.

## [2.0.45] - 2026-08-13

### Security

- `@phylopic/www`: rate-limit and cache collection permalink creation (security audit M9).

## [2.0.44] - 2026-08-12

### Changed

- Root `resolutions` pin `@aws-sdk/client-s3@3.1093.0`; `@phylopic/utils-aws` peer/dev dependency aligned to `^3.1093.0` for `@phylopic/api`, `@phylopic/contribute`, `@phylopic/publish`,
  `@phylopic/source-client`, and `@phylopic/www`.
- Root `resolutions` pin `sharp@0.34.5` (was `0.35.3`) to stay within Next.js optional dependency range.

### Fixed

- `@phylopic/www`: permalink page TypeScript error from duplicate `@aws-sdk/client-s3` installs when calling `@phylopic/utils-aws` `getJSON`.

### Removed

- `@changesets/cli` and root scripts `changeset`, `release`, and `version-packages`.

### Security

- `@phylopic/source-models`: configurable JWT issuer and audience.
- `@phylopic/api`: Swagger UI SRI pins and HTTPS API docs URLs.
- `@phylopic/www`: redirect `/api` to HTTPS API docs.
- `@phylopic/publish`: path containment checks in filesystem helpers.
- `@phylopic/utils`: require 64-character SHA-256 digests in `isHash`.
- `@phylopic/www`: upgraded `ws` to `7.5.13` (CVE-2026-48779).
- Upgraded `vite` to `5.4.21` (CVE-2025-62522) for packages that use `vitest`
  (`@phylopic/api`, `@phylopic/api-models`, `@phylopic/source-client`, `@phylopic/source-models`,
  `@phylopic/utils`).
- `@phylopic/api`: upgraded `@hapi/wreck` to `18.1.2` (CVE-2026-48022).

## [2.0.43] - 2026-08-11

### Fixed

- `@phylopic/utils-api` `1.0.14`: `JSON_API_HEADERS` for third-party JSON APIs.
- `@phylopic/source-client` `1.4.5`: fix Postgres pool connection race on parallel `getPG()` calls.
- `@phylopic/ui` `1.7.14`: external autocomplete `Accept` headers; dev CSP for localhost/127.0.0.1.
- `@phylopic/edit` `1.9.17`: Next.js 15 breadcrumb links; merge error handling.
- `@phylopic/contribute` `2.4.19`, `@phylopic/www` `2.14.28`: dev CSP headers.

## [2.0.42] - 2026-08-11

### Fixed

- `aws` `1.2.2`: grant `s3:PutObjectTagging` on source-image keys so `edit` can accept submissions.

## [2.0.41] - 2026-08-11

### Fixed

- `aws` `1.2.1`: grant `s3:PutObjectTagging` on submission trash keys for editorial and contribute deletes.

## [2.0.40] - 2026-08-11

### Fixed

- `@phylopic/utils` `1.2.3`: `@phylopic/utils/svg/lite` (regex SVG sanitization without jsdom).
- `@phylopic/api` `2.13.4`: use svg/lite on `POST /uploads` to avoid `ERR_REQUIRE_ESM` in the uploader Lambda.

## [2.0.39] - 2026-08-11

### Fixed

- `@phylopic/source-client` `1.4.4`: `createSourcePool()` (one Postgres connection per serverless instance).
- `@phylopic/contribute` `2.4.18`: use capped pool so API routes do not exhaust RDS connections (`53300`).
- `@phylopic/edit` `1.9.16`: same pool cap.

## [2.0.38] - 2026-08-11

### Fixed

- `@phylopic/api` `2.13.3`: fix `POST /uploads` Lambda init crash (`jsdom` bundled incorrectly by esbuild).

## [2.0.37] - 2026-08-11

### Fixed

- `@phylopic/api` `2.13.2`: CORS preflight for cross-origin `POST /uploads` (route `OPTIONS /uploads` through the `dynamic` Lambda).

## [2.0.36] - 2026-08-11

### Fixed

- `@phylopic/api` `2.13.1`: CORS preflight for cross-origin `POST /uploads`.
- `@phylopic/contribute` `2.4.17`: replace invalid stored magic-link token instead of returning `403` on authorize.

## [2.0.35] - 2026-08-11

### Changed

- `@phylopic/api` `2.13.0`: removed deprecated `postResolveObjects` and `twitter:image`; upgraded `@phylopic/api-models` to `1.4.0`.
- `@phylopic/api-models` `1.4.0`: removed deprecated `Image._links["twitter:image"]`.
- `@phylopic/publish` `1.12.12`: stopped emitting `twitter:image` in image JSON; upgraded `@phylopic/api-models` to `1.4.0`.
- `@phylopic/contribute` `2.4.16`, `@phylopic/ui` `1.7.13`, `@phylopic/utils-api` `1.0.13`, `@phylopic/www` `2.14.27`: upgraded `@phylopic/api-models` to `1.4.0`.

## [2.0.34] - 2026-08-11

### Changed

- `@phylopic/api` `2.12.0`: HTTPS API documentation on `api-docs.phylopic.org`.
- `@phylopic/www` `2.14.26`: `https://` links to API documentation.

## [2.0.33] - 2026-08-10

### Security

- `@phylopic/api` `2.11.5`: rate-limit unauthenticated `POST /collections`; generic unexpected error messages.
- `@phylopic/source-client` `1.4.3`: generic error messages from `handleAPIError`.
- `@phylopic/contribute` `2.4.15`, `@phylopic/edit` `1.9.15`, `@phylopic/publish` `1.12.10`: upgraded
  `@phylopic/source-client` to `1.4.3`.
- `@phylopic/www` `2.14.25`: escape `<` in JSON-LD script payloads.

## [2.0.32] - 2026-08-10

### Security

- `aws` `1.2.0`: scoped `phylopic-publish` IAM policy for the publication pipeline.
- `@phylopic/publish` `1.12.8`: credential chain fallback for unified operator profile.

## [2.0.31] - 2026-08-10

### Fixed

- `@phylopic/contribute` `2.4.14`: Magic-link redemption for emails that already have a contributor row.

## [2.0.30] - 2026-08-10

### Fixed

- Root `resolutions` pin `jsdom@26.1.0` and `cssstyle@4.2.1` after `jsdom@27` still pulled an
  ESM-only `@csstools/css-calc` chain on serverless.

## [2.0.29] - 2026-08-10

### Fixed

- Root `resolutions` pin `jsdom@27.0.0` and `html-encoding-sniffer@4.0.0` to fix serverless
  `ERR_REQUIRE_ESM` from the `jsdom` 28 / `@exodus/bytes` dependency chain (`@phylopic/contribute`).

## [2.0.28] - 2026-08-10

### Fixed

- `@phylopic/www` `2.14.24`: Remove unpublished `@aws-sdk/credential-provider-web-identity` version pin.
- `@phylopic/contribute` `2.4.11`: Same dependency fix.

## [2.0.27] - 2026-08-10

### Fixed

- `@phylopic/www` `2.14.23`: Permalink creation OIDC/S3 bundling fix.
- `@phylopic/contribute` `2.4.10`: Same OIDC static-import fix for S3/SES.
- `@phylopic/utils-aws` `1.1.1`: Static import of `@vercel/functions/oidc`.

## [2.0.26] - 2026-08-10

### Fixed

- `@phylopic/www` `2.14.22`: Collection Page creation via same-origin API proxy.

## [2.0.25] - 2026-08-10

### Security

- Vercel OIDC federation for `@phylopic/www` and `@phylopic/contribute` (`@phylopic/utils-aws`
  `1.1.0`).

## [2.0.24] - 2026-08-09

### Security

- Yarn resolutions pin transitive dependencies with known vulnerabilities (`postcss`, `sharp`, `serialize-javascript`, `brace-expansion`, `js-yaml`, `nanoid`, `phin`, `xml2js`, `fast-uri`, `core-js-compat`).

## [2.0.23] - 2026-08-09

### Changed

- Upgraded `turbo` to `2.10.9`.

## [2.0.22] - 2026-08-09

### Changed

- Upgraded to Node.js 24.

## [2.0.21] - 2026-07-22

### Changed

- Upgraded `@changesets/cli` to `2.31.1`.
- Upgraded `prettier` to `3.9.6`.

### Security

- Upgraded `turbo` to `2.10.6`.

## [2.0.20] - 2026-03-17

### Changed

- Upgraded `turbo` to `2.8.17`.

## [2.0.19] - 2026-01-05

### Changed

- Upgraded `turbo` to `2.7.2`.

## [2.0.18] - 2025-09-25

### Changed

- Updated `caniuse-lite`.
- Upgraded `@changesets/cli` to `2.29.7`.
- Upgraded `prettier` to `3.6.2`.
- Upgraded `turbo` to `2.5.8`.

## [2.0.17] - 2025-01-23

### Changed

- Upgraded `turbo` to `2.5.4`.

## [2.0.16] - 2025-01-02

### Changed

- Updated `caniuse-lite`.
- Upgraded `turbo` to `2.3.3`.

## [2.0.15] - 2024-07-05

### Changed

- Upgraded `turbo` to `2.0.6`.

## [2.0.14] - 2024-06-21

### Changed

- Upgraded `turbo` to `2.0.4`.

## [2.0.13] - 2024-06-15

### Changed

- Upgraded `turbo` to `2.0.3`.

## [2.0.12] - 2024-04-13

### Changed

- Upgrades:
    - Node.js 20.
    - All dependencies.
- Switched from `mocha` to `vitest`.

## [2.0.11] - 2024-03-27

### Changed

- Upgraded `turbo` to `1.13.0`.

## [2.0.10] - 2024-01-29

### Changed

- Upgraded `turbo` to `1.11.3`.
- Updated `caniuse-lite`.

## [2.0.9] - 2023-06-26

### Changed

- Upgraded `turbo` to `1.10.6`.
- Updated `caniuse-lite`.

## [2.0.8] - 2023-05-17

### Changed

- Upgraded `turbo` to `1.9.7`.

## [2.0.7] - 2023-05-14

### Changed

- Upgrades:
    - Node.js 18.
    - TypeScript 5.0.4.

## [2.0.6] - 2023-04-30

### Changed

- Upgraded `next` to `13.3.1`.

## [2.0.5] - 2023-04-23

### Changed

- Upgraded `turbo` to `1.9.3`.

## [2.0.4] - 2023-04-01

### Changed

- Upgraded `turbo` to `1.8.8`.

## [2.0.3] - 2023-03-24

### Changed

- Upgraded `turbo` to `1.8.5`.

## [2.0.2] - 2023-02-29

### Changed

- Upgraded `turbo` to `1.8.3`.

## [2.0.1] - 2023-02-21

### Changed

- Upgraded `turbo` to `1.8.1`.

## [2.0.0] - 2023-02-12
