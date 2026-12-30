# _PhyloPic_ Curation API

This [Next.js](https://nextjs.org/) application is an API for managing data for [_PhyloPic_](https://www.phylopic.org): reviewing submissions, revising taxonomy, and maintaining images. It is meant to be used by AI agents, through an MCP server, under a curator's direction. It has no web pages.

It is intended to replace the [Editing webapp](../edit). So far it only has the foundation: authentication, configuration, and a status route.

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

This requires the following environment variables in `.env.local`:

| Variable               | Purpose                                                   |
| ---------------------- | --------------------------------------------------------- |
| `CURATE_API_TOKEN`     | Token that callers must send. Use `openssl rand -hex 32`. |
| `PGHOST`               | Postgres host for `phylopic-source`                       |
| `PGPASSWORD`           | Postgres password                                         |
| `PGPORT`               | Postgres port (optional)                                  |
| `PGUSER`               | Postgres login role (`phylopic_source`)                   |
| `S3_ACCESS_KEY_ID`     | Access key for the uploads and source-image buckets       |
| `S3_REGION`            | Region of those buckets                                   |
| `S3_SECRET_ACCESS_KEY` | Secret key for those buckets                              |

Database and storage values in `.env.local` take precedence over the shell, which may have `PG*` variables exported for [`publish`](../publish).

## Authentication

Every route under `/api` requires the header `Authorization: Bearer {CURATE_API_TOKEN}`. This is enforced in [`middleware.ts`](./middleware.ts), so new routes are covered automatically. If no token is configured, all requests are denied.

## Routes

| Route         | Method | Purpose                                                                                      |
| ------------- | ------ | -------------------------------------------------------------------------------------------- |
| `/api/status` | `GET`  | Confirms that the database and storage are reachable, and whether they are `live` or `local` |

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
