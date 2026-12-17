# AGENTS.md

Guide for coding agents working on Quran Radio, a VS Code extension that streams Quran radio and recitations through an external media player.

Read these first, they are the source of truth:

- [dev-guide.md](dev-guide.md): setup, checks, adding a reciter or radio.
- [RELEASING.md](RELEASING.md): semver rules, changelog rules, release steps, what the pipeline enforces.
- [CHANGELOG.md](CHANGELOG.md): Keep a Changelog format, shown on the Marketplace page.
- [README.md](README.md): user-facing features and settings.

## Ground rules

- The extension has active users. Nothing may crash or break existing settings. Prefer the smallest diff that solves the task.
- Never commit to `master`. Work on a branch and open a PR. `master` is protected: PRs need green CI (`test` on ubuntu/windows/macos plus both CodeQL `Analyze` jobs).
- Every user-visible change adds a line under `## [Unreleased]` in CHANGELOG.md.
- Do not approve release deployments or create `v*` tags unless the maintainer asks. Tags are admin-only, and the `marketplace` environment needs the maintainer's approval.
- Keep this file current. When your work adds something the next agent must know (a new module, command, setting, workflow, constraint, or a gotcha you had to work around), update AGENTS.md in the same PR. Put details that belong to humans too in dev-guide.md or RELEASING.md and link them from here. Remove lines that are no longer true.

## Layout

| Path | What it does |
| ---- | ------------ |
| `src/extension.ts` | Activation, wires commands, status bar, reminder, the "Quran Radio" output channel |
| `src/commands.ts` | Command ID constants (a unit test checks them against `package.json`) |
| `src/catalog.ts` | Stations (live and recited), surah list, URL builders, mp3quran.net fallbacks |
| `src/radio.ts` | Play flow: connectivity check, player resolution, first playable URL, user error messages |
| `src/player.ts` | Player table (vlc, mpv, ffplay, mpg123), discovery, spawn/stop, playback state. No `vscode` import |
| `src/config.ts` | Reads settings and resolves the player |
| `src/probe.ts` | `servesAudio` / `firstPlayable` URL checks |
| `src/statusBar.ts`, `src/reminder.ts` | Status bar item, periodic reminder |
| `src/test/unit` | Mocha unit tests, no VS Code needed |
| `src/test/integration` | Runs the extension inside a downloaded VS Code |
| `src/test/e2e` | Manual, Linux only, plays real audio |
| `scripts/` | `changelog.mjs` (release prep, release notes), `check-streams.mjs` (station health) |
| `.github/workflows` | `ci.yml`, `release.yml`, `codeql.yml`, `stream-check.yml` (weekly) |

## Commands

```sh
npm ci
npm run lint && npm run compile
npm run test:unit
npm run test:scripts        # node --test for scripts/
npm run test:integration    # needs a display (CI uses xvfb)
npm run test:e2e            # manual, real players, see below
npm run check:streams       # after compile, hits every station URL
```

## Constraints that are easy to break

- **Old VS Code support.** `engines.vscode` is `^1.50.0`, `@types/vscode` is pinned to 1.50.0 and TypeScript targets es6. Do not use newer VS Code APIs or bump these. Dependabot ignores `@types/vscode` on purpose.
- **Security.** `quranradio.playerPath` and `quranradio.vlc_path` have `"scope": "machine"` so a workspace cannot inject an executable. Keep that (a unit test asserts it), and keep spawning players without a shell (`spawn` with an args array, see `src/player.ts`).
- **Station URLs.** `src/test/unit/catalog.test.ts` holds the exact URL for every station. Changing a URL builder must keep that table byte-identical unless the change is intended.
- **Fallbacks.** A reciter only gets an mp3quran.net fallback when it is the same recitation (same reciter and style). If none matches, the user gets a clear error, not a different recitation.
- **Lint.** ESLint naming rules apply to object keys too, so HTTP headers use lowercase keys (`range`).

## Adding a media player

Add an entry to the `players` table in `src/player.ts` (binaries, known paths per OS, args builder), add it to the `quranradio.player` enum in `package.json`, and extend `src/test/unit/player.test.ts`. The player must exit on its own when the stream ends and must not need a terminal or window.

## Running the e2e tests locally

- Snap VLC may refuse signals from a process confined by AppArmor (`EACCES` on kill). Run the suite unconfined:
  `systemd-run --user --wait --pipe --quiet --working-directory="$PWD" -E PATH -E HOME -E DISPLAY -E WAYLAND_DISPLAY -E XDG_RUNTIME_DIR -E DBUS_SESSION_BUS_ADDRESS npm run test:e2e`
- Players that are not installed are skipped. Use `pgrep -ax <player>` (not `-af`) to check for leftover processes.

## CI notes

- A Linux job failing with `ETIMEDOUT` while downloading VS Code is a network flake: `gh run rerun <id> --failed`.
- Third-party actions are pinned by commit SHA. Keep them pinned when updating.
- PRs and master pushes that change only `*.md` files or `LICENSE` skip the work steps in the `test` jobs; the jobs still run and pass because they are required checks. Do not move this to `paths-ignore` or a job-level `if:`, that would leave the required checks pending. Release tags always run the full suite.
