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

To try the extension by hand, run `npm run dev`. It compiles and opens an Extension Development Host (your installed `code`) with a separate profile in `.vscode-test/dev-user`, so your own settings and extensions are untouched. The verse appears every minute; edit that profile's settings to try other values. F5 with the "Run Extension" config does the same inside VS Code.

Two more checks run outside the PR pipeline:

```sh
npm run test:e2e        # manual pre-release check: plays ~20 s of audio with real VLC (Linux)
npm run check:streams   # after `npm run compile`: checks every station URL still serves audio
```

`check:streams` also runs every Monday through the **Stream check** workflow; a failed run emails the repo owner.

## Adding a reciter or radio

Add one line to `stations` in [src/catalog.ts](src/catalog.ts), then add its expected URL to the table in [src/test/unit/catalog.test.ts](src/test/unit/catalog.test.ts).

## Changelog and releases

Every PR with a user-visible change adds a line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md). Versioning rules and the release steps are in [RELEASING.md](RELEASING.md).
