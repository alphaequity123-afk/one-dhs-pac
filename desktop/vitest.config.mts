import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// The desktop application's unit tests: the file store, the application's address and the bridge's checks.
// They need no Electron: the main process's modules are plain Node.
// Slide Builder's tests are the files named slides-*; they have a run of their own (slides/vitest.config.mts).
export default defineConfig({
  root: fileURLToPath(new URL("./", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../", import.meta.url)) } },
  test: { include: ["tests/unit/**/*.test.ts"], exclude: [...configDefaults.exclude, "tests/unit/slides-*.test.ts"], testTimeout: 30000 },
});
