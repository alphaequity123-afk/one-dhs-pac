// grow.ts <scale> [slides/dist | dist]: opens and closes the program five times with nothing changed, and says what size is kept each time
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const DESKTOP = process.env.DESKTOP ?? "/home/user/slide-builder/desktop";
const { _electron: electron } = createRequire(join(DESKTOP, "package.json"))("playwright-core") as typeof import("playwright-core");
const scale = process.argv[2] ?? "2.25", root = mkdtempSync(join(tmpdir(), "grow-"));
const settings = () => { const at = join(root, "data"); const found = existsSync(at) ? readdirSync(at).filter(name => name.endsWith(".json")) : []; for (const name of found) { try { const one = JSON.parse(readFileSync(join(at, name), "utf8")); if (one.window) return JSON.stringify(one.window); } catch { /* not this one */ } } return "nothing kept"; };
for (let turn = 1; turn <= 5; turn++) {
  const app = await electron.launch({ executablePath: createRequire(join(DESKTOP, "package.json"))("electron") as unknown as string, args: [join(DESKTOP, process.argv[3] ?? "slides/dist"), "--no-sandbox", `--user-data-dir=${join(root, "data")}`, `--force-device-scale-factor=${scale}`], env: { ...process.env, HOME: join(root, "home"), XDG_DOCUMENTS_DIR: join(root, "docs") } as Record<string, string> });
  const page = await app.firstWindow(); await page.locator("h1").first().waitFor(); await page.waitForTimeout(1200);
  const now = await app.evaluate(({ BrowserWindow, screen }) => { const own = BrowserWindow.getAllWindows()[0]; return { normal: own.getNormalBounds(), content: own.getContentBounds(), area: screen.getPrimaryDisplay().workArea, scale: screen.getPrimaryDisplay().scaleFactor }; });
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].close(); }).catch(() => undefined);
  await new Promise(done => { app.process().once("exit", done); setTimeout(done, 6000); });
  console.log(turn, JSON.stringify(now), "kept:", settings());
}
rmSync(root, { recursive: true, force: true });
