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

## [1.10.9] - 2026-12-31

### Security

- Upgraded `axios` to `1.22.0`.
- Upgraded `dompurify` to `3.5.3` (via `@phylopic/utils`).

## [1.10.8] - 2026-11-28

### Security

- Next.js security patch.

## [1.10.7] - 2026-11-02

### Security

- Next.js security patch.

## [1.10.6] - 2026-10-02

### Changed

- Node selector and identifier editor searches send one PhyloPic API request per external taxon suggestion instead of
  up to three (via `@phylopic/client-components`).

## [1.10.5] - 2026-10-02

### Security

- Upgraded `@phylopic/ui` to `1.8.1` and `@phylopic/client-components` to `1.0.1`.
- Patch upgrade for `sharp`, fixing `libheif` vulnerabilities.

## [1.10.4] - 2026-09-17

### Changed

- Import client-side UI from `@phylopic/client-components` instead of `@phylopic/ui`.
- Modal max height uses `svh` instead of `vh`.
- Add explicit `@phylopic/utils-api` dependency.

### Removed

- Unused editor context containers, views, and legacy webpack globals stylesheet.
- Redundant `@vercel/kv` dependency.

## [1.10.3] - 2026-09-17

### Added

- Distinct favicons and web app manifest.

## [1.10.2] - 2026-09-11

### Changed

- Patch upgrade for `next`.
- Upgraded `@phylopic/ui` to `1.7.18`.

## [1.10.1] - 2026-09-02

### Changed

- Upgraded `@phylopic/ui` to `1.7.17`.

### Security

- Minor upgrade for `sharp`, fixing `libvips` vulnerabilities.
- Patch upgrade for `nanoid`.

## [1.10.0] - 2026-09-01

### Added

- `FundraiserSection` on the home page to set campaign goal and manual offset via `GET`/`PATCH /api/fundraiser`.

## [1.9.21] - 2026-09-01

### Removed

- "Phylogeny" link on Home Page.

## [1.9.20] - 2026-08-29

### Fixed

- Avoid a client-side crash when external search resolves return nodes without `_embedded`.

### Changed

- Upgraded `@phylopic/ui` to `1.7.16`.

## [1.9.19] - 2026-08-19

### Changed

- Upgraded `@phylopic/source-client` to `1.4.7`.

## [1.9.18] - 2026-08-12

### Changed

- Upgraded `@phylopic/source-client` to `1.4.6`.
- Upgraded `@phylopic/source-models` to `1.1.4`.
- Upgraded `@phylopic/ui` to `1.7.15`.
- Upgraded `@phylopic/utils` to `1.2.4`.

## [1.9.17] - 2026-08-11

### Fixed

- Breadcrumb links no longer nest `<a>` inside Next.js `<Link>` (Next.js 15).
- Catch merge/absorb API failures instead of surfacing uncaught promise rejections.

### Changed

- Upgraded `@phylopic/source-client` to `1.4.5`.
- Upgraded `@phylopic/ui` to `1.7.14`.

## [1.9.16] - 2026-08-11

### Fixed

- Cap the shared Postgres pool at one connection per serverless instance (`createSourcePool`).

## [1.9.15] - 2026-08-10

### Security

- Upgraded `@phylopic/source-client` to `1.4.3`.

## [1.9.14] - 2026-08-10

### Fixed

- Upgraded `@phylopic/ui` to `1.7.12`.

## [1.9.13] - 2026-08-10

### Fixed

- Upgraded `@phylopic/ui` to `1.7.11`.

## [1.9.12] - 2026-08-09

### Security

- Patch upgrade for `next`.
- Upgraded `@phylopic/source-models` to `1.1.3`.
- Upgraded `@phylopic/source-client` to `1.4.2`.
- Upgraded `@phylopic/ui` to `1.7.10`.
- Upgraded `@phylopic/utils` to `1.2.2`.
- Upgraded `eslint-config-phylopic` to `1.0.6`.

## [1.9.11] - 2026-08-09

### Changed

- Upgraded `@phylopic/source-client` to `1.4.0`.

## [1.9.10] - 2026-08-09

### Changed

- Upgraded `@phylopic/source-client` to `1.3.5`.

## [1.9.9] - 2026-08-09

### Security

- Global security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`, and others) on all routes.

## [1.9.8] - 2026-08-09

### Changed

- Upgraded `@phylopic/ui` to `1.7.8`.

## [1.9.7] - 2026-08-09

### Changed

- Upgraded to Node.js 24.

## [1.9.6] - 2026-08-07

### Security

- The development server now binds to `127.0.0.1` instead of all interfaces. This application has no authentication and holds credentials for the source data, so binding to `0.0.0.0` (the `next dev` default) made every mutating route reachable by any other device on the network while it was running.

## [1.9.5] - 2026-07-26

### Added

- `User-Agent` header identifying _PhyloPic_ in requests to the _Paleobiology Database_ (`paleobiodb.org`) API.

### Fixed

- Upgraded `@phylopic/ui` to fix `Suspense` errors.

## [1.9.4] - 2026-07-23

### Changed

- Major upgrade for `next`, to version 15.
- Updated Next.js configuration for version 15: removed `swcMinify` and set `outputFileTracingRoot`.

## [1.9.3] - 2026-07-22

### Changed

- Minor upgrades for `sass` and `swr`.
- Patch upgrades for `clsx` and `slugify`.

### Security

- Minor upgrade for `axios`.

## [1.9.2] - 2026-03-17

### Added

- Splitting out charset from `Content-Type` header for data type checks in error handling.

## [1.9.1] - 2026-01-05

### Security

- Minor upgrade for `react`.
- Patch upgrade for `next`.

## [1.9.0] - 2025-01-16

### Changed

- Using a table to list submissions.

## [1.8.0] - 2025-01-12

### Added

- Ability to restore nodes from externals.

### Fixed

- Links to contributors were incorrect in Contributors Index Page.

## [1.7.1] - 2025-01-07

### Fixed

- Could not approve submissions because `unlisted` was not being generated for new images.

## [1.7.0] - 2025-01-02

### Added

- Control for whether an image is listed or not.

## [1.6.0] - 2024-11-25

### Changed

- Redirecting to original target node when an external is deactivated, instead of the Nodes Page.

## [1.5.5] - 2024-06-21

### Changed

- Upgraded Next.js to 14.2.4.

## [1.5.4] - 2024-04-15

### Changed

- Updates to name normalization.
- Normalizing name lists in _GBIF_ and _Open Tree of Life_ resolvers.

## [1.5.3] - 2024-04-14

### Changed

- Upgraded `simple-digraph` to `1.1.1`.

## [1.5.2] - 2024-04-13

### Changed

- Upgraded all dependencies.

## [1.5.1] - 2024-04-13

### Changed

- Replaced `training.paleobiodb.org` with `paleobiodb.org`.

## [1.5.0] - 2024-03-27

### Added

- Showing incomplete submissions as faded.

## [1.4.1] - 2024-02-17

### Fixed

- Linting issues.

## [1.4.0] - 2024-02-17

### Added

- Redirects for image and node links with slugs.

## [1.3.1] - 2023-11-05

### Fixed

- Links to submissions for Contributor Pages.

## [1.3.0] - 2023-11-05

### Added

- Contributor Pages.

## [1.2.4] - 2023-06-26

### Fixed

- No more flickering between build versions.

## [1.2.2] - 2023-05-17

### Changed

- Upgraded `@phylopic/utils-api` to `1.0.2`.

## [1.2.1] - 2023-05-14

### Changed

- Upgrades:
    - Node.js 18.
    - TypeScript 5.0.4.

## [1.2.0] - 2023-05-02

### Added

- GBIF to search capabilities.

## [1.1.1] - 2023-04-30

### Changed

- Upgraded `next` to `13.3.1`.

## [1.1.0] - 2023-04-25

### Changed

- Using `GET /resolve/{authority}/{namespace}` instead of `POST /resolve/{authority}/{namespace}` for external resolvers.

## [1.0.3] - 2023-04-22

### Fixed

- Issue with _Open Tree of Life_ resolver.

### Removed

- Console logging for reducers.

## [1.0.2] - 2023-03-24

### Changed

- Updates for revisions to `SourceClient`.
- No longer updating `image` entity's `modified` timestamp when file is updated.

## [1.0.1] - 2023-03-10

### Fixed

- The _Open Tree of Life_ resolver was not including the search result in the lineage list.

## [1.0.0] - 2023-02-12
