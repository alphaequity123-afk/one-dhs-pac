import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// Slide Builder's unit tests: the files in desktop/tests/unit whose names start with "slides-". They sit beside Course
// Builder's, share its helpers, and need no Electron. Course Builder's own run (desktop/vitest.config.mts) leaves them out.
export default defineConfig({
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../", import.meta.url)) } },
  test: { include: ["tests/unit/slides-*.test.ts"], testTimeout: 30000 },
});
