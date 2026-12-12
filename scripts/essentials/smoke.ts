// Exercise the staged artifact in an isolated process. No real services or credentials.
import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { paths, views } from "../../lib/essentials/content.ts";

const port = 18238;
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["live-relay.cjs"], {
  cwd: "output/runtime",
  stdio: "inherit",
  env: {
    PATH: process.env.PATH,
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    PAC_UNIT: "dhs",
    NEXT_TELEMETRY_DISABLED: "1",
  },
});
try {
  for (let i = 0; i < 80; i++) {
    assert.equal(
      child.exitCode,
      null,
      "Runtime exited before its first request",
    );
    if (
      await fetch(base + "/essentials/logo.webp")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(150);
  }
  const assets = new Set(["/essentials/sans.woff2"]);
  for (const key of views) {
    const response = await fetch(base + paths[key], {
      redirect: "manual",
      headers: { accept: "text/html" },
    });
    assert.equal(response.status, 200, paths[key] + " HTTP " + response.status);
    const html = await response.text();
    assert(
      html.includes('data-view="' + key + '"'),
      "Missing compact view " + key,
    );
    assert(
      !html.includes("/_next/static/chunks/"),
      "Unexpected hydration scripts",
    );
    for (const [, url] of html.matchAll(
      /(?:href|src)="(\/essentials\/[^"]+)"/g,
    ))
      assets.add(url);
  }
  for (const path of assets) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
    assert(!res.headers.get("content-type")?.includes("html"), path);
    await res.arrayBuffer();
  }
  for (const path of [
    paths.inside + "?full=1",
    "/learn?view=role",
    "/ask",
    "/program-introduction",
    "/welcome",
    "/accessibility",
    "/support",
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
    assert(
      (await res.text()).includes("/_next/static/"),
      "Full page missing " + path,
    );
  }
  assert.equal((await fetch(base + "/essentials/missing")).status, 404);
  assert.equal(
    (
      await fetch(base + "/api/inside-dsd/ideas", {
        method: "POST",
        headers: { Origin: base },
        body: "{}",
      })
    ).status,
    503,
  );
  console.log(
    "Verified",
    views.length,
    "compact pages,",
    assets.size,
    "assets, full routes, unknown views and offline submission protection.",
  );
} finally {
  if (child.exitCode === null) {
    const done = once(child, "exit");
    child.kill("SIGTERM");
    await done;
  }
}
