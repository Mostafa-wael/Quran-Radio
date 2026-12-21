# Releasing Quran Radio

This guide covers how changes reach users: which version number to pick, how to write the changelog, and how to publish. A normal release is one command, one PR and one tag. Everything else is checked by the pipeline.

## The release cycle at a glance

```text
 PRs merged to master      Release PR             Tag              Approval        Published
 (each adds a line   -->   npm run release:x -->  git push   -->   you click  -->  Marketplace
  to [Unreleased])         bump + date            v1.2.3           Approve         + GitHub release
```

There are no release branches. Every release is cut from `master`, and fixes go forward in a new version.

## Version numbers

Versions use `MAJOR.MINOR.PATCH`, following [Semantic Versioning](https://semver.org/). For this extension, "the public API" means what users touch: commands, settings, the status bar button and the station list.

| Bump | When | Examples |
|---|---|---|
| **Patch** `1.0.0 → 1.0.1` | Bug fixes and security fixes that change nothing users must relearn | Fix a crash, fix a dead station URL, find VLC in a new install location, patch a vulnerability, add a reciter or station |
| **Minor** `1.0.1 → 1.1.0` | New things that keep every existing setting and command working | Add a setting or command, raise the minimum VS Code version |
| **Major** `1.1.0 → 2.0.0` | Anything that can break a user's setup or habits | Remove or rename a command or setting, change a setting's meaning, remove a station, stop using VLC |

Rules that keep this predictable:

- Pick the highest bump that applies. A release with one fix and one new setting is a minor release. A new reciter or station alone is a patch.
- Refactors, tests, CI and docs-only changes don't need their own release. They ship with the next user-visible change.
- Never reuse or move a version. The Marketplace rejects a version that was already published, and only an admin can move a release tag.
- Raising `engines.vscode` is a minor bump, and the changelog must say so. Users on older VS Code keep the last version that supports them, so nothing breaks for them. They just stop getting updates.
- Don't bump the version in feature PRs. Only the release PR changes it.

## Changelog rules

[CHANGELOG.md](CHANGELOG.md) is shown on the Marketplace page, so it's written for users, not developers.

- Every PR with a user-visible change adds a line under `## [Unreleased]`.
- Group lines under these headings, and only include the ones you need: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`.
- Describe what the user notices, not what the code does. Write "Playback works on macOS", not "Fix platform check in player.ts".
- Leave out refactors, test changes and CI changes.

## How to release

### 1. Prepare the release PR

From an up-to-date `master`, run the command for the bump you chose:

```sh
git checkout master && git pull --ff-only
git checkout -b release/next
npm run release:patch   # or release:minor, release:major
```

The command:

- Stops with an error if `[Unreleased]` is empty, before changing anything.
- Bumps the version in `package.json` and `package-lock.json`.
- Renames `[Unreleased]` to `[x.y.z] - today's date`, and adds a fresh empty `[Unreleased]` above it.
- Prints the tag command to run after merging.

Example output:

```text
Prepared 1.0.1. Open a PR, merge it, then: git tag v1.0.1 && git push origin v1.0.1
```

Review the diff, commit, push, and open a PR. Merge it once CI is green.

Before tagging, run the playback check on Linux with VLC installed. It plays about 20 seconds of audio:

```sh
npm run test:e2e
```

It checks, with real VLC and the real CDN, that play streams the live radio, that stop leaves your own VLC running, that a reciter and surah play, and that a verse pauses and resumes what is playing. CI can't run it because it has no VLC, speakers or stable internet. CI does check the real ffplay behavior (`npm run test:players`), and the weekly Stream check workflow checks every station URL. The full list of test tiers is in [dev-guide.md](dev-guide.md#tests-what-runs-where). If VLC is a snap and the check can't stop it, run it from a terminal opened from the dock or app menu: on Ubuntu, apps opened from the Files app get an AppArmor label that snap VLC won't take signals from.

### 2. Tag the merged commit

```sh
git checkout master && git pull --ff-only
git tag v1.0.1 && git push origin v1.0.1
```

### 3. Approve the release

The **Release** workflow starts and runs the full CI again. Then it pauses at the `marketplace` environment and waits for your approval. Open the run from the **Actions** tab, check it, and click **Review deployments > Approve**.

### 4. Check the result

After approval, the workflow publishes to the Marketplace and creates a GitHub release with the `.vsix` and the changelog notes attached. Then:

- Confirm the new version on the [Marketplace page](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio). It can take a few minutes to appear.
- Install the update in VS Code and press play once.

## Security fixes

Security fixes follow the same cycle, but as fast as possible:

1. Fix the issue in a PR with a test that fails without the fix. Keep the PR description factual and don't publish exploit details before the release.
2. Add a line under `### Security` in `[Unreleased]`.
3. Release it as a **patch** straight after merging, even if other changes are waiting.
4. If the issue was reported privately, credit the reporter in the changelog line, if they agree.

Private vulnerability reporting is on, so anyone can report a security issue privately from the repo's **Security > Report a vulnerability** page. Reports arrive as private advisories that only you can see. If it's ever turned off, it lives under **Settings > Advanced Security**.

Dependency updates from Dependabot need a release only if they change what ships to users. The extension has no runtime dependencies today, so dev-tool updates never need one.

## If a release goes wrong

The Marketplace doesn't allow replacing a published version, so you fix forward:

1. Revert or fix the problem in a PR.
2. Release the next patch version.

Unpublishing the whole extension is possible from the publisher page, but it removes the extension for every user. Use it only for a serious security incident.

## What the pipeline enforces

These checks run automatically, so none of them can be skipped by accident.

| Check | Where | Blocks |
|---|---|---|
| Every change to `master` goes through a PR with lint, tests on Linux, Windows and macOS, and CodeQL all green | Ruleset "Protect master" | Untested code on the release branch |
| Only repository admins can create, move or delete `v*` tags | Ruleset "Release tags: admin only" | Anyone else starting a release |
| The tag must point to a commit on `master` | `release.yml` | Releases from unmerged branches |
| The tag must match `package.json` | `release.yml` | Publishing the wrong version |
| `CHANGELOG.md` must have notes for the version | `release.yml` | Releases with no notes |
| Full CI runs again on the tagged commit | `release.yml` reusing `ci.yml` | Publishing a broken build |
| The maintainer must approve the publish, and admins can't bypass it | Environment `marketplace` | Unattended or unauthorized publishes |
| The Marketplace accepts uploads only from `release.yml` in this repo, running in `marketplace` | Trusted Publishing policy | Stolen-token publishes (no token exists) |

## Configuration you must keep in sync

Publishing uses Marketplace **Trusted Publishing**: GitHub proves the workflow's identity to the Marketplace, so no token is stored anywhere. The policy is on the [publisher page](https://marketplace.visualstudio.com/manage/publishers/mostafawael) under **Trusted Publishing**:

| Field | Value |
|---|---|
| Repository owner | `Mostafa-wael` |
| Repository | `Quran-Radio` |
| Workflow | `release.yml` |
| Environment | `marketplace` |

If you rename the workflow file, the environment or the repository, update the policy too, or publishing fails.

## Manual fallback

If GitHub Actions is down and a fix can't wait, build the package locally and upload it by hand on the [publisher page](https://marketplace.visualstudio.com/manage/publishers/mostafawael):

```sh
npm ci && npx vsce package
```

Tag the same commit afterwards so the history stays complete. The Release run that the tag starts will fail at the publish step, because the version already exists, so reject it at the approval step.
