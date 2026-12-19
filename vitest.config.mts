import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.{ts,tsx,mjs}"],
    // Editorial integrity checks replay the complete 65 MiB source corpus.
    // Bound worker memory and allow those checks to finish on build machines.
    maxWorkers: 2,
    testTimeout: 60000,
    // Tests never call the research index; the ones that cover it inject a fake fetch or mock the client.
    env: { ASK_RESEARCH: "off" },
  },
});
