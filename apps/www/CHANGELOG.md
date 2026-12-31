# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

- Collection combined license uses `getCombinedLicenseUrl` from `@phylopic/api-models` instead of local helpers.

### Deprecated

### Fixed

### Removed

### Security

## [2.18.6] - 2026-12-31

### Security

- Upgraded `axios` to `1.22.0`.
- Upgraded `ua-parser-js` to `0.7.42` (via `react-json-view`).

## [2.18.5] - 2026-11-28

### Security

- Next.js security patch.

## [2.18.4] - 2026-11-02

### Security

- Next.js security patch.

## [2.18.3] - 2026-10-02

### Changed

- Hid the fundraiser banner for the October 2026 campaign, which reached its goal in under a day (via
  `@phylopic/fundraiser`). PayPal donations are still recorded. The May 2027 campaign is unaffected.

## [2.18.2] - 2026-10-02

### Changed

- Search sends one PhyloPic API request per external taxon suggestion instead of up to three (via
  `@phylopic/client-components`). About half of all API origin traffic was these requests, and bursts of them were
  throttled by the API's Lambda concurrency limit.

## [2.18.1] - 2026-10-02

### Security

- Upgraded `@phylopic/ui` to `1.8.1` and `@phylopic/client-components` to `1.0.1`.
- Patch upgrade for `sharp`, fixing `libheif` vulnerabilities.

## [2.18.0] - 2026-10-01

### Changed

- `vercel.json` limits Git deployments to `@phylopic/www/prod`. Other branches (including `main`) no longer create preview deployments.
- Node, image, contributor, and lineage pages use `revalidate: false` instead of hourly. Their data is pinned to `NEXT_PUBLIC_BUILD`, and each publish redeploys, so pages are rendered once per build.

### Removed

- Vercel Web Analytics (`@vercel/analytics`).

## [2.17.3] - 2026-10-01

### Fixed

- Fundraiser PayPal webhook records net donation amounts (gross minus PayPal fee) instead of gross.

## [2.17.2] - 2026-09-17

### Changed

- Import client-side UI from `@phylopic/client-components` instead of `@phylopic/ui`.
- Use `svh`/`svw` viewport units for layout sizing.

### Fixed

- Image usage article static props validate API responses with `fetchResult`.

### Removed

- Pocket Phylogenies materials, orphan service worker files, unused `FilterMode` analytics export, and orphan ExpandableLineageBreadcrumbs stylesheet.
- Redundant `@vercel/kv` dependency.

## [2.17.1] - 2026-09-17

### Changed

- Distinct favicons and web app manifest.

## [2.17.0] - 2026-09-16

### Changed

- Search `<datalist>` suggestions debounce for 500ms after typing pauses.
- Search input uses `readOnly`-until-interaction and `type="text"` with search keyboard hints instead of a hidden focus-stealer decoy.

### Fixed

- iOS Safari no longer autofocuses the search field on page load.
- iOS Safari search typing is no longer disrupted by autocomplete suggestions updating mid-keystroke.

## [2.16.0] - 2026-09-13

### Added

- Required `NEXT_PUBLIC_BUILD` for static generation and client build context.

### Changed

- Server-side PhyloPic API calls include `build` to avoid 307 redirect round-trips.

### Removed

- `BuildChecker` client component that cache-busted `GET /` on every page load.
- `POST /api/revalidate` on-demand revalidation endpoint.
- `getBuildStaticProps()` and the `PageLayout` `build` prop.
- Server-side `GET /` lookup for the current build number (`getBuild.ts`).

## [2.15.3] - 2026-09-11

### Added

- Override for age of _Aves_.

## [2.15.2] - 2026-09-11

### Changed

- Patch upgrade for `next`.
- Upgraded `@phylopic/ui` to `1.7.18`.

## [2.15.1] - 2026-09-02

### Changed

- Upgraded `@phylopic/ui` to `1.7.17`.

### Security

- Minor upgrade for `sharp`, fixing `libvips` vulnerabilities.
- Patch upgrade for `nanoid`.

## [2.15.0] - 2026-09-01

### Added

- Semiannual hosting fundraiser banner (May and October, UTC) with progress toward a goal and PayPal donate link.
- `GET /api/fundraiser` public status endpoint and `POST /api/fundraiser/paypal` PayPal IPN handler.
- Shared `@phylopic/fundraiser` package (Upstash Redis campaign state).
- Centralized PayPal donate URL in `src/donate/PAYPAL_DONATE_URL.ts`.

### Changed

- Donate links across the site now use the shared PayPal donate URL constant.

## [2.14.39] - 2026-08-29

### Changed

- Upgraded `@phylopic/ui` to `1.7.16`.

## [2.14.38] - 2026-08-20

### Fixed

- Production CSS: strip UTF-8 BOMs inserted when CSS modules are concatenated, which prevented the first rule in each module from matching in production.

### Changed

- `yarn build` fails when minified CSS still contains BOMs or split flex-list rules.

## [2.14.37] - 2026-08-20

### Fixed

- Production CSS: disable cssnano `mergeRules`, which split `flex-wrap` into a shared rule emitted before `display: inline-flex` and reset wrapping on flex lists.

### Changed

- `yarn build` verifies minified CSS does not split `display:flex` and `flex-wrap:wrap` across rules for the same selector.

## [2.14.36] - 2026-08-20

### Fixed

- `NodeListView`: use one variant class per list so production CSS keeps `flex-wrap: wrap`.
- `NomenView`: include serif `font-family` on part classes used alongside `.main`.

## [2.14.35] - 2026-08-19

### Fixed

- `BulletList`: keep `flex-wrap: wrap` on the same class as `inline-flex` so production minification does not drop wrapping.

## [2.14.34] - 2026-08-19

### Changed

- Upgraded `@phylopic/utils-aws` to `1.1.3`.

## [2.14.33] - 2026-08-19

### Fixed

- Node Pages: restored horizontal wrapping layout for synonym lists in details.

## [2.14.32] - 2026-08-13

### Security

- Rate-limit OpenSearch suggestions and TimeTree proxy routes; require numeric NCBI taxon IDs.

## [2.14.31] - 2026-08-13

### Added

- Rate limiting on `GET /api/permalinks/collections/{uuid}` (30 requests/hour per IP, 10/hour per
  collection) and an in-memory hash cache keyed by collection UUID and build index.

### Changed

- `GET /api/permalinks/collections/{uuid}` accepts only `GET`, `HEAD`, and `OPTIONS`; successful
  responses include `Cache-Control` for repeat requests.

### Security

- Rate-limit and cache collection permalink creation (security audit M9).

## [2.14.30] - 2026-08-12

### Fixed

- Node page: restored bullet separators between subgroup links in breadcrumbs and details.

## [2.14.29] - 2026-08-12

### Changed

- Upgraded `@phylopic/utils-aws` to `1.1.2`; `@aws-sdk/client-s3` peer dependency now `^3.1093.0`.
- Upgraded `@phylopic/api-models` to `1.4.1`.
- Upgraded `@phylopic/source-models` to `1.1.4`.
- Upgraded `@phylopic/styles` to `1.0.1`.
- Upgraded `@phylopic/ui` to `1.7.15`.
- Upgraded `@phylopic/utils-api` to `1.0.15`.
- Upgraded `@phylopic/utils` to `1.2.4`.

### Fixed

- Permalink page: TypeScript error when passing `S3Client` to `@phylopic/utils-aws` `getJSON` from
  duplicate `@aws-sdk/client-s3` installs.

### Security

- Redirect `/api` to HTTPS API docs.
- Upgraded `ws` to `7.5.13` (via `@next/bundle-analyzer`), fixing memory-exhaustion DoS from
  tiny WebSocket fragments (CVE-2026-48779).

## [2.14.28] - 2026-08-11

### Fixed

- Development Content Security Policy allows localhost WebSocket and HTTP connections.

### Changed

- Upgraded `@phylopic/ui` to `1.7.14`.
- Upgraded `@phylopic/utils-api` to `1.0.14`.

## [2.14.27] - 2026-08-11

### Changed

- Upgraded `@phylopic/api-models` to `1.4.0`.

## [2.14.26] - 2026-08-11

### Changed

- Links and the `/api` redirect target use `https://api-docs.phylopic.org`.

## [2.14.25] - 2026-08-10

### Security

- Escape `<` in JSON-LD script payloads.

## [2.14.24] - 2026-08-10

### Fixed

- Removed invalid direct dependency on `@aws-sdk/credential-provider-web-identity@^3.1093.0`
  (that version was never published; the package is already provided transitively by
  `@aws-sdk/client-s3`).

## [2.14.23] - 2026-08-10

### Fixed

- Permalink creation uses a statically imported Vercel OIDC credential provider so S3 writes work
  on Vercel (avoids a bundled `require("@vercel/functions/oidc")` runtime failure).

## [2.14.22] - 2026-08-10

### Fixed

- Collection Pages are created through same-origin `POST /api/collections` instead of a
  cross-origin `POST` to the API’s `303` response, which could fail in the browser.

## [2.14.21] - 2026-08-10

### Security

- S3 clients use Vercel OIDC (`AWS_ROLE_ARN`) when configured, falling back to static keys for
  local development. Upgraded `@phylopic/utils-aws` to `1.1.0`; added `@vercel/functions`.

## [2.14.20] - 2026-08-10

### Security

- External identifier resolve redirects accept only relative `Location` paths from the API, blocking open redirects to third-party sites.

## [2.14.19] - 2026-08-10

### Security

- `POST /api/revalidate` accepts only `Authorization: Bearer` (no query-string secret), compares tokens with a timing-safe check, and revalidates only allowlisted paths.

## [2.14.18] - 2026-08-10

### Fixed

- No longer setting a `User-Agent` header on client-side requests to the _Paleobiology Database_ API.
- Upgraded `@phylopic/ui` to `1.7.12`.

### Removed

- Progressive Web App service worker (`next-pwa`).

## [2.14.17] - 2026-08-10

### Fixed

- Upgraded `@phylopic/ui` to `1.7.11`.

## [2.14.16] - 2026-08-09

### Fixed

- Footer no longer sits above a large empty margin in production builds, where a BOM in concatenated CSS chunks prevented the footer's `position: fixed` rule from matching.

## [2.14.15] - 2026-08-09

### Changed

- No longer generating static paths for Lineage Pages.

## [2.14.14] - 2026-08-09

### Fixed

- Added missing `@phylopic/utils-aws` dependency so Vercel production builds resolve permalink S3 imports.

## [2.14.13] - 2026-08-09

### Security

- Patch upgrade for `next`.
- Upgraded `@phylopic/api-models` to `1.3.7`.
- Upgraded `@phylopic/source-models` to `1.1.3`.
- Upgraded `@phylopic/ui` to `1.7.10`.
- Upgraded `@phylopic/utils` to `1.2.2`.
- Upgraded `@phylopic/utils-api` to `1.0.12`.
- Upgraded `eslint-config-phylopic` to `1.0.6`.

## [2.14.12] - 2026-08-09

### Changed

- No longer generating static paths for Contributor or Image Pages.

## [2.14.11] - 2026-08-09

### Fixed

- `getStaticPropsResult` handles forbidden API responses during static generation.

## [2.14.10] - 2026-08-09

### Changed

- No longer generating static paths for Node Pages from Quick Links.

### Security

- Global security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`, and others) on all routes.

## [2.14.9] - 2026-08-09

### Changed

- Upgraded `@phylopic/api-models` to `1.3.6`, `@phylopic/ui` to `1.7.8`, and `@phylopic/utils-api` to `1.0.11`.

## [2.14.8] - 2026-08-09

### Changed

- Upgraded to Node.js 24.

## [2.14.7] - 2026-08-09

### Fixed

- Creating a Collection Page from the Collections Drawer no longer follows the API’s `303` redirect in the browser. The client reads the collection UUID from the redirect response body instead, avoiding cross-origin redirect failures when posting to `POST /collections`.

## [2.14.6] - 2026-08-08

### Security

- `POST /api/revalidate` now fails closed when `REVALIDATE_TOKEN` is unset. Previously a missing token compared equal to a missing `secret` query parameter and left on-demand revalidation public.

## [2.14.5] - 2026-07-26

### Added

- `User-Agent` header identifying _PhyloPic_ in requests to the _Paleobiology Database_ (`paleobiodb.org`) API.

### Fixed

- Upgraded `@phylopic/utils-api` to fix `Suspense` errors.

## [2.14.4] - 2026-07-23

### Changed

- Major upgrade for `next`, to version 15.
- Minor upgrade for `next-seo`.
- Updated Next.js configuration for version 15: replaced deprecated `images.domains` with `images.remotePatterns`, removed `swcMinify`, and set `outputFileTracingRoot`.

## [2.14.3] - 2026-07-22

### Changed

- Minor upgrades for `compress-json`, `sass`, and `swr`.
- Patch upgrades for `clsx` and `slugify`.

### Security

- Minor upgrade for `axios`.
- Patch upgrade for `jsonwebtoken`.

## [2.14.2] - 2026-03-17

### Added

- Splitting out charset from `Content-Type` header for data type checks in error handling.

## [2.14.1] - 2026-01-05

### Security

- Minor upgrade for `react`.
- Patch upgrade for `next`.

## [2.14.0] - 2025-09-27

### Added

- New article, "Usage of Images", with links in various places.
- Articles Index Page.

## [2.13.3] - 2025-09-25

### Fixed

- Updated Quick Links to reflect name change from _Endopterygota_ to _Holometabola_.

## [2.13.2] - 2025-07-21

### Added

- Override for the age of _Mammalia_.

## [2.13.1] - 2025-04-07

### Changed

- Store links now point to Patreon instead of Gumroad.

## [2.13.0] - 2025-01-03

### Added

- Warning to Image Pages when an image is unlisted.

### Changed

- Disabled indexing for Image Pages when the image is unlisted.

### Removed

- Any Contributor Page where the contributor has no listed images.
- Metadata keywords from Image Pages that are unlisted.

## [2.12.6] - 2025-01-02

### Fixed

- Correct slug for pan-Lissamphibia (=_Amphibia_) in Quick Links.

## [2.12.5] - 2024-08-24

### Fixed

- Correct UUID for _Spiralia_ in Quick Links.

## [2.12.4] - 2024-08-24 [YANKED]

### Changed

- Upgraded Next.js to 14.2.4.

### Fixed

- Some data in `QUICK_LINKS` was outdated.

## [2.12.3] - 2024-08-07

### Added

- New taxa to Quick Links.

## [2.12.2] - 2024-06-21

### Changed

- Upgraded Next.js to 14.2.4.

## [2.12.1] - 2024-06-18

### Fixed

- Wrong separator was being used for attributions in some cases.

## [2.12.0] - 2024-06-15

### Changed

- Revised collection attribution to include anonymous entries.

### Fixed

- Image Page nav looked awkward when there were no buttons (_Pan-Biota_).

## [2.11.0] - 2024-04-13

### Changed

- Upgrades:
    - Node.js 20.
    - All dependencies.
- Switched from `mocha` to `vitest`.

### Removed

- Link for `mocha` on Donations Page.

## [2.10.3] - 2024-04-13

### Fixed

- Link to documentation for the _Paleobiology Database_ API.

## [2.10.2] - 2024-04-13

### Fixed

- URL for documentation for the _Paleobiology Database_ API.

## [2.10.1] - 2024-04-13

### Changed

- Replaced `training.paleobiodb.org` with `paleobiodb.org`.

## [2.10.0] - 2024-04-07

### Fixed

- Safari focus issue for search input.

## [2.9.2] - 2024-04-05

### Added

- Overriding age estimates for some more nodes.

### Changed

- Showing "Recent" instead of "Recent – present".

## [2.9.1] - 2024-03-30

### Added

- Predefined age for _Praeanthropus garhi_.

### Fixed

- Predefined ages were only showing up in `dev` mode.

## [2.9.0] - 2024-03-30

### Added

- Ages for Lineage Nodes, taken primarily from _Timetree of Life_ and _The Paleobiology Database_.

### Changed

- Moved Lineage Pages to a subfolder of the full Node Page path.

## [2.8.2] - 2024-03-18

### Removed

- Temporarily removed Pocket Phylogenies section on Home Page to decrease bandwidth. (Will move images to alternate host and reinstate section later.)

## [2.8.1] - 2024-02-17

### Security

- Protecting API routes from external domains.

## [2.8.0] - 2024-02-17

### Added

- Support for `phylopic/nodes` identifiers to `/resolve/[authority]/[namespace]/[objectID]` path.

### Changed

- Verbiage change for Search Input.

## [2.7.0] - 2024-01-24

### Added

- Paragraph about sponsors on Image Collection Pages.

## [2.6.12] - 2024-01-04

### Changed

- Description of `vectorFile` in API Recipes article.

## [2.6.11] - 2023-12-18

### Added

- Source file in Image Downloads.

### Changed

- Verbiage for vector file in Image Downloads.

## [2.6.10] - 2023-12-18

### Added

- Missing mention of _GBIF_ API in API Recipes Article.

## [2.6.9] - 2023-08-30

### Fixed

- Issue with updating build number.

## [2.6.8] - 2023-06-26

### Fixed

- Updated two taxa in Quick Links.

## [2.6.7] - 2023-06-26 [YANKED]

### Fixed

- Not allowing build #0.

## [2.6.6] - 2023-06-26 [YANKED]

### Fixed

- No more flickering between build versions.

## [2.6.5] - 2023-06-04

### Changed

- Replaced _Nephrozoa_ with _Bilateria_ in Quick Links.

## [2.6.4] - 2023-05-17

### Changed

- Upgraded `@phylopic/utils-api` to `1.0.2`.

## [2.6.3] - 2023-05-17

### Changed

- Revalidation endpoint takes `path` parameter.

### Fixed

- Revalidation endpoint was not working properly.

## [2.6.2] - 2023-05-17

### Changed

- Using Quick Links to generate list of initially-generated static Node Pages.

### Fixed

- No longer potentially returning "Not Found" state for invalid fetch errors.

## [2.6.1] - 2023-05-14

### Changed

- Upgrades:
    - Node.js 18.
    - TypeScript 5.0.4.

## [2.6.0] - 2023-05-02

### Added

- GBIF to search capabilities.

### Changed

- Search suggestions return full URL.
- Search: node results appear in a separate container from resolutions.

## [2.5.3] - 2023-04-30

### Added

- Section on _GBIF_ to _API Recipes_ article.

### Changed

- Upgraded `next` to `13.3.1`.

## [2.5.2] - 2023-04-25

### Fixed

- Invalid links for "snails" and "mollusks" in Quick Links.

## [2.5.1] - 2023-04-25

### Fixed

- Width issue for search asides and results.

## [2.5.0] - 2023-04-25

### Changed

- Image List View on Home Page to Image Rail.
- Refactored styling for content width.
- Hiding drag-and-drop prompt for Collections Drawer if device does not have hovering capabilities.
- Using `GET /resolve/{authority}/{namespace}` instead of `POST /resolve/{authority}/{namespace}` for external resolvers.
- Updated examples for resolving external objects in the _API Recipes_ article.

### Fixed

- Scroll issue on mobile sizes.
- Footer could be too wide for mobile sizes.
- Quick links now have appropriate line breaks.

## [2.4.2] - 2023-04-20

### Fixed

- Issue with _Open Tree of Life_ resolver.

## [2.4.1] - 2023-04-20

### Added

- Redirect for `/sponsorship`.

### Changed

- Refactored `useCollectionLicense()`.

## [2.4.0] - 2023-04-03

### Added

- Quick Links to Home Page.

### Fixed

- Width of Pocket Phylogenies header on Home Page.

## [2.3.0] - 2023-04-01

### Added

- API Recipes Page.
- Custom event tracking.
- "Buy Me a Coffee" link on Home Page.

### Changed

- Always showing _Pan-Biota_ link in Node Page breadcrumbs.

### Fixed

- Direct links (including slug) for entities in several places.
- Canonical URL for Donate: Cancel Page.
- Display error on Nodes Page.

### Removed

- "Taxonomic Groups" link from Node Page breadcrumbs.

## [2.2.1] - 2023-03-27

### Added

- Loader to Collection Pages.

### Changed

- Pocket Phylogenies take up the full screen width.

### Fixed

- Collection Pages were displaying inaccurate information before data loaded.

## [2.2.0] - 2023-03-26

### Added

- SEO improvements (taxonomic names in body, keywords, revised titles and descriptions, etc.).
- Loaders on Lineage Pages.

## [2.1.2] - 2023-03-24

### Added

- Cache-buster based on modification date for image file views.

## [2.1.1] - 2023-03-21

### Fixed

- Updated paths for revalidation.

## [2.1.0] - 2023-03-21

### Changed

- Added slugs to Contributor, Image, and Node Page URLs.
- Simplified silhouette `alt` descriptions.

### Fixed

- Wrapped all dynamically-loaded components in `<Suspense>`.

## [2.0.10] - 2023-03-19

### Changed

- Removed schema from some outbound `https` links and external image links.
- Updated link for API Docs.
- Replaced `/donate` links with direct URL.
- Updated `rel` attribute for links.

### Removed

- Unused page for `/donate`.

## [2.0.9] - 2023-03-13

### Changed

- Drastically reducing SWR fallback payload for Lineage Pages.

## [2.0.8] - 2023-03-10

### Fixed

- The _Open Tree of Life_ resolver was not including the search result in the lineage list.

## [2.0.7] - 2023-03-06

### Added

- More properties to `ImageObject` metadata.

### Removed

- No longer setting `document.domain`.

## [2.0.6] - 2023-02-29

### Added

- Blur image and `sizes` attribute for Pocket Phylogenies.

### Changed

- Not optimizing social media icons in footers.
- Not including `build` query in silhouette image URLs.
- Made `alt` text for the backs of Pocket Phylogenies more descriptive.

### Fixed

- Using more widely-accepted ARIA attribute (`aria-describedby`) for search input description.

## [2.0.5] - 2023-02-21

### Added

- Redirect for `public/social/1200x1200.png`.

### Removed

- `public/social/1200x1200.png`

## [2.0.4] - 2023-02-18

### Changed

- Serving all social media images from `images.phylopic.org`.

### Deprecated

- `public/social/1200x1200.png`

## [2.0.3] - 2023-02-13

### Added

- Extra attributes to searchbar form.

## [2.0.2] - 2023-02-13

### Added

- Vercel analytics.

## [2.0.1] - 2023-02-13

### Changed

- Removed `lazyOnLoad` strategy for Google Measurement script.

## [2.0.0] - 2023-02-12
