import { defineConfig } from "@vscode/test-cli";

// Manual pre-release playback check with real VLC and the live CDN (plays audio). Not used by CI. See dev-guide.md (tier 6) and RELEASING.md.
export default defineConfig({
  files: "out/test/e2e/**/*.test.js",
  mocha: { ui: "bdd", timeout: 60000 },
});
