import { defineConfig } from "@vscode/test-cli";

// Manual pre-release playback check with real VLC (plays audio). Not used by CI. See RELEASING.md.
export default defineConfig({
  files: "out/test/e2e/**/*.test.js",
  mocha: { ui: "bdd", timeout: 60000 },
});
