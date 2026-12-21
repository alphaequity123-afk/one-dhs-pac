import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    // .tsx too: the component tests render on the server with the app's own React, so they need no browser.
    include: ["tests/**/*.test.{ts,tsx,mjs}"],
    // The served browser scripts are compiled from browser/ (scripts/browser/build.mjs) before any test reads them.
    globalSetup: ["scripts/browser/vitest-setup.mjs"],
    // Editorial integrity checks replay the complete 65 MiB source corpus.
    // Bound worker memory and allow those checks to finish on build machines.
    maxWorkers: 2,
    testTimeout: 60000,
    // Tests never call the research index; the ones that cover it inject a fake fetch or mock the client.
    env: { ASK_RESEARCH: "off" },
  },
});
