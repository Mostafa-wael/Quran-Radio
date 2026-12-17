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

## Release

1. In a PR, bump `version` in `package.json` and add a `CHANGELOG.md` entry. Merge it once CI is green.
2. Tag the merged commit with the same version and push the tag:

   ```sh
   git checkout master && git pull --ff-only
   git tag v1.0.1 && git push origin v1.0.1
   ```

3. The `Release` workflow runs CI again, checks that the tag matches `package.json`, publishes to the VS Code Marketplace and creates a GitHub release with the `.vsix` attached.

It needs the `VSCE_PAT` secret (an Azure DevOps token with the Marketplace > Manage scope) in the `marketplace` environment or as a repository secret.

## Manual fallback

`npx vsce package` builds a `.vsix` you can upload by hand at the [publisher page](https://marketplace.visualstudio.com/manage/publishers/mostafawael).
