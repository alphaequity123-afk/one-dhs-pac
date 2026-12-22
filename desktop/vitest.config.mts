import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// The desktop application's unit tests: the file store, the application's address and the bridge's checks.
// They need no Electron: the main process's modules are plain Node.
export default defineConfig({
  root: fileURLToPath(new URL("./", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../", import.meta.url)) } },
  test: { include: ["tests/unit/**/*.test.ts"], testTimeout: 30000 },
});
