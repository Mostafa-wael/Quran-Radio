# Dev-Guide

## Setup and checks

```sh
npm ci                      # install (npm only, no yarn)
npm run lint
npm run compile
npm run test:unit           # fast, no VS Code needed
npm run test:integration    # downloads VS Code and runs the extension in it
```

CI runs all of the above on Linux, Windows and macOS for every PR.

## Adding a reciter or radio

Add one line to `stations` in [src/catalog.ts](src/catalog.ts), then add its expected URL to the table in [src/test/unit/catalog.test.ts](src/test/unit/catalog.test.ts).

## Changelog and releases

Every PR with a user-visible change adds a line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md). Versioning rules and the release steps are in [RELEASING.md](RELEASING.md).
