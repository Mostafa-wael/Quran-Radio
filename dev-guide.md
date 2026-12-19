# Dev-Guide

## Setup and checks

```sh
npm ci                      # install (npm only, no yarn)
npm run lint
npm run compile
npm run test:coverage       # unit tests plus the coverage gate (.c8rc.json), no VS Code needed
npm run test:scripts        # tests for scripts/
npm run test:players        # real ffplay against a local audio server (skipped without ffplay and ffmpeg)
npm run test:integration    # downloads VS Code and runs the extension in it (needs a display, CI uses xvfb)
npm test                    # compile, then all of the above except test:players
```

To try the extension by hand, run `npm run dev`. It packages the extension, installs it into a separate profile in `.vscode-test/dev-user` and opens your installed `code` on it, so your own settings and extensions are untouched. The verse appears every minute; edit that profile's settings to try other values. For breakpoints use F5 with the "Run Extension" config.

## Tests: what runs where

A behavior is tested at the lowest tier that can prove it. Anything that needs the public internet stays out of the PR gate because it is flaky.

| Tier | Command | Needs | Runs in CI | Proves |
| ---- | ------- | ----- | ---------- | ------ |
| 1 Unit | `npm run test:coverage` | Node | every PR, 3 OSes | Logic and every user flow, against a fake `vscode` module. Fails below the coverage floor in `.c8rc.json` |
| 2 Scripts | `npm run test:scripts` | Node | every PR, 3 OSes | Release tooling (`scripts/changelog.mjs`) |
| 3 Integration | `npm run test:integration` | Downloads VS Code, a display | every PR, 3 OSes | Real activation and real settings events. Three smoke tests, keep it that way |
| 4 Players | `npm run test:players` | `ffplay` and `ffmpeg`, no display, no sound card, no internet | every PR, Linux only | The real binary: our args are accepted, it exits at the end of the stream, stop leaves other players alone, pause and resume |
| 5 Stream check | `npm run check:streams` | Internet | weekly, or run the **Stream check** workflow by hand. A failed run emails the repo owner | Every station URL still serves audio |
| 6 Playback | `npm run test:e2e` | Linux, VLC, speakers, internet | never | The one thing nothing else can: real VLC (including snap confinement) and the real CDN, end to end. Run it before tagging a release |

Tier 6 plays about 20 seconds of audio. Tier 4 is silent: it uses SDL's dummy audio driver.

### Adding a test for a new feature

1. **Pick the tier.** Almost everything is tier 1. Go higher only for what a fake cannot prove.
2. **A new flow** (command, notification, picker, timer): add an `it(...)` to the test file named after the module in `src/test/unit` (`radio.test.ts`, `verseNotifier.test.ts`, ...), or a new file for a new module. The unit tests load a fake `vscode` from `src/test/unit/helpers/fakeVscode.ts`:
   - `fake.reset()` in `beforeEach`; `fake.presetConfig(key, value)` sets a setting, `await fake.setConfig(key, value)` changes it and fires the settings event.
   - `fake.answer(...)` queues what the user does: each message or picker takes the next answer, and an empty queue means dismissed. Pass `new Promise(() => undefined)` for a notification the user leaves open.
   - Assert on `fake.shown` (every message and picker with its buttons), `fake.updates` (settings written), `fake.commands` (registered commands) and `fake.statusItems`.
   - `fake.globalState({...})` stands in for `context.globalState`; `failNext()` makes the next save fail.
   - `await fake.settle()` after an action whose result comes through a promise.
3. **Replace what talks to the outside world** with `stubExports(module, { fn })` from `helpers/stub.ts` (player, config, `https`, `radio`). Restore it in `afterEach`. For built-ins use `import https = require("https")`, not `import * as`, which produces a copy that cannot be patched. Stub before the code under test captures the function (for example before `activate()`).
4. **Timers**: `mock.timers.enable({ apis: ["setInterval", "Date"] })` from `node:test`, then `mock.timers.tick(ms)`; `mock.timers.reset()` in `afterEach`. Import only `mock` from `node:test`, never its `beforeEach` or `afterEach`, which would shadow mocha's.
5. **If `src` uses a `vscode` API the fake lacks**, add it to `fakeVscode.ts` in the same PR.
6. **A new setting** needs a plain `description` (with the default) in `package.json`, `enum` with `enumDescriptions` for a fixed set, and a README row listing every value. `manifest.test.ts` fails until they exist. A new command needs its ID in `src/commands.ts`, `package.json` and the README commands table.
7. **A new player** needs an entry in the `players` table and a row in the args test in `src/test/unit/player.test.ts`. Add it to `src/test/players` only if it can run silently in CI.
8. **Check the test can fail.** Break the code under test on purpose, see the test fail, then revert.

## Adding a reciter or radio

Add one line to `stations` in [src/catalog.ts](src/catalog.ts), then add its expected URL to the table in [src/test/unit/catalog.test.ts](src/test/unit/catalog.test.ts). That table is the only test it needs; `check:streams` covers the live URL.

## Changelog and releases

Every PR with a user-visible change adds a line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md). Versioning rules and the release steps are in [RELEASING.md](RELEASING.md).
