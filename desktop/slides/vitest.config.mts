import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// Slide Builder's unit tests: the files in desktop/tests/unit whose names start with "slides-". They sit beside Course
// Builder's, share its helpers, and need no Electron. Course Builder's own run (desktop/vitest.config.mts) leaves them out.
// The files are run one after another, never side by side. Two of them run the Windows scripts, and each of those has
// a moment where a program named "Slide Builder" is open on this computer: an install going on in the other file at
// that moment would rightly be refused.
export default defineConfig({
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../", import.meta.url)) } },
  test: { include: ["tests/unit/slides-*.test.{ts,tsx}"], testTimeout: 30000, fileParallelism: false },
});
