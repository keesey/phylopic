# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Foundation for the curation API: token authentication, configuration, a status route, and a local mode with sample data.
- Routes for submissions, images, nodes, external links, contributors, and the fundraiser.
- Emails to contributors, by themselves or when rejecting a submission. By themselves, they fail if they cannot be sent.
- Fingerprints, to refuse a change based on an outdated read.
- Dry runs, an operation log, and undoing operations.
- Read-only MCP server, with tools for researching submissions, comparing silhouettes, and searching the taxonomic tree.
- Routes for the images of a clade, and for how a node is illustrated.
- Search and lineages of external taxonomic databases (GBIF, NCBI, the Open Tree of Life, and the Paleobiology Database), with the nodes linked to them.
- Measurement of how closely outlines match, for finding duplicates.
- Search of all images for the outlines closest to a submission or image, using an index built by `yarn index-silhouettes`.
- Comparison of submissions for taxa without nodes, using their closest supertaxon.
- Notes about marks that image generators leave in files, when viewing or comparing silhouettes.
- Guide for agents, by task. They inform and advise the curator, who reviews every submission.
- `.env.example`, documenting the configuration.
- Importing a taxon that its database considers a synonym is refused, instead of creating a child of the accepted taxon.
