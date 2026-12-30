# PhyloPic

_[PhyloPic](https://www.phylopic.org)_ is an open database of freely reusable silhouettes of life forms. Code for _PhyloPic_ resides in this [monorepo](https://turborepo.org/docs).

Most of the code for _PhyloPic_ is [TypeScript](https://www.typescriptlang.org/).

## Projects

### Apps

| Project Path                    | Description                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [api](./apps/api)               | Serverless API for accessing _PhyloPic_ data (includes API documentation)                            |
| [contribute](./apps/contribute) | Public webapp for contributing silhouette images                                                     |
| [curate](./apps/curate)         | Private API (run locally) for curating _PhyloPic_ through AI agents; will replace `edit`             |
| [edit](./apps/edit)             | Private webapp (run locally) for managing _PhyloPic_, including contribution review and data editing |
| [publish](./apps/publish)       | Code for administrating _PhyloPic_, including publishing releases and managing source files          |
| [www](./apps/www)               | Public webapp for searching for and viewing silhouette images                                        |

### Packages

| Project Path                                                | Description                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [api-models](./packages/api-models)                         | Type declarations and utility files for data models used by the API           |
| [eslint-config-phylopic](./packages/eslint-config-phylopic) | ESLint configurations used throughout the project                             |
| [fundraiser](./packages/fundraiser)                         | Semiannual fundraiser campaign state                                          |
| [source-client](./packages/source-client)                   | Client object for reading and writing source models and files                 |
| [source-models](./packages/source-models)                   | Type declarations and utility files for data models used in the source bucket |
| [styles](./packages/styles)                                 | Stylesheet values and mixins                                                  |
| [tsconfig](./packages/tsconfig)                             | Typescript configurations used throughout the project                         |
| [ui](./packages/ui)                                         | Commonly-used React components for user interfaces                            |
| [utils](./packages/utils)                                   | Common code                                                                   |
| [utils-api](./packages/utils-api)                           | Common code related to using the API in a webapp                              |
| [utils-aws](./packages/utils-aws)                           | Common code related to Amazon Web Services                                    |

### Database scripts

The scripts for creating the project's Postgres databases are in [sql](./sql/README.md).

### AWS principals

The IAM policies for the apps that authenticate to AWS with access keys are in [aws](./aws/README.md), along with the rollout order for changing them.

## Getting started

[Yarn](https://classic.yarnpkg.com/) (v1.22 or higher) is required for this monorepo project. [Node.js](https://nodejs.org/en/download/) (v24 or higher) is also required for most apps.

Run `yarn` from the project root to install dependencies.

### Prerequisites

Running the scripts in the [publish](./apps/publish) project requires additional prerequisites. See [the documentation](./apps/publish/README.md#prerequisites) for details.

## Formatting and linting

To clean up formatting for all source files in all projects, run:

```sh
yarn format
```

To lint all source files and automatically fix certain issues:

```sh
yarn lint
```

## Testing

To run unit tests in all projects that have them:

```sh
yarn test
```

## Running locally

If you are running against your own databases, you will need to set those up. _PhyloPic_ uses [Postgres](https://www.postgresql.org/) databases. Scripts for creating them are listed in the [sql](./sql/README.md) documentation.

Certain apps require environment variables to be set before they can be run locally. See each app's documentation for details:

- [api](./apps/api/README.md#environment-variables)
- [contribute](./apps/contribute/README.md#environment-variables)
- [curate](./apps/curate/README.md#running-with-live-data)
- [edit](./apps/edit/README.md#environment-variables)
- [publish](./apps/publish/README.md#environment-variables)
- [www](./apps/www/README.md#environment-variables)

It may be easiest to focus on setting up a particular app and running it on its own. But, if you have them all set up, you can run them all locally at the same time with this command:

```sh
yarn dev
```

Apps will run on the following ports:

| App Project                     | Port   |
| ------------------------------- | ------ |
| [api](./apps/api)               | `3003` |
| [contribute](./apps/contribute) | `3002` |
| [curate](./apps/curate)         | `3005` |
| [edit](./apps/edit)             | `3001` |
| [www](./apps/www)               | `3000` |

## Releasing versions

The [semantic versioning](https://semver.org/) of the monorepo is only updated when root dependencies are updated (for example, `turborepo`), or potentially when major changes are made. To create a new version:

- Update `version` in [`package.json`](./package.json).
- Update [`CHANGELOG.md`](./CHANGELOG.md), moving all `[Unreleased]` items into a new entry for the new version.
- Commit the changes.
- Tag the commit with `@phylopic/v[M].[m].[p]`, where `[M]`, `[m]`, and `[p]` are integers denoting the major version, minor version, and patch version, respectively. Example: `@phylopic/v2.0.9`. Push the tag to `origin`.

## Apps and packages

Each subproject (app or package) has its own [semantic versioning](https://semver.org/). To release a new version:

- Update `version` in the subproject's `package.json`.
- Update the subproject's `CHANGELOG.md`, moving all `[Unreleased]` items into a new entry for the new version.
- Commit the changes.
- Tag the commit with `@phylopic/[subproject]/v[M].[m].[p]`, where `[subproject]` is the name of the project (for example, `www`) and `[M]`, `[m]`, and `[p]` are integers denoting the major version, minor version, and patch version, respectively. Example: `@phylopic/www/v2.6.12`. Push the tag to `origin`.
- For apps, publish the new version:
    - For `api`, run `yarn deploy` (publishes the API and its documentation).
    - For `contribute`, reset the `@phylopic/contribute/prod` branch to the release's commit and push to `origin`. Deployment can be monitored in Vercel.
    - For `www`, reset the `@phylopic/www/prod` branch to the release's commit and push to `origin`. Deployment can be monitored in Vercel.
    - No action is necessary for `edit` or `publish`, which are only run locally.

## Contributing

To contribute to the development of _PhyloPic_, please read the guidelines in [`CONTRIBUTING.md`](./CONTRIBUTING.md) and the [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md), and contact Mike Keesey ([`keesey+phylopic@gmail.com`](mailto:keesey+phylopic@gmail.com)). The repository is open and may be forked, with pull requests made back into the original repository.

## Further documentation

- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Contributing](./CONTRIBUTING.md)
- [AWS S3 Bucket Structure](./S3.md)
- [Subdomains](./SUBDOMAINS.md)
