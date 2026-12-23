// Exercise the staged artifact in an isolated process. No real services or credentials.
import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync } from "node:fs";
import inventory from "./original-media.json" with { type: "json" };
import {
  recordings as mediaLinks,
  paths,
  views,
} from "../../lib/essentials/content.ts";
import { byUnit, unitId } from "../../lib/unit.ts";

const port = 18237;
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["live-relay.cjs"], {
  cwd: "output/runtime",
  stdio: "inherit",
  env: {
    PATH: process.env.PATH,
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    // The application that was built: run this with the PAC_UNIT the build had.
    PAC_UNIT: unitId(),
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
    // Every width offered in srcset must exist, including the 4K copies.
    for (const [, set] of html.matchAll(/srcset="([^"]+)"/g))
      for (const entry of set.split(","))
        assets.add(entry.trim().split(/\s+/)[0]);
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
    byUnit({ dsd: "/program-foundation", dhs: "/program-introduction" }),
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
  // Exercise all original packaged recordings over HTTP including seeking.
  // This never opens a remote URL and does not require storage credentials.
  const files = Object.keys(inventory.files);
  const recordings = files.filter((path) =>
    /^public\/.*\.(?:mp4|mp3)$/.test(path),
  );
  for (const file of recordings) {
    const path = "/" + file.slice("public/".length);
    const expected = readFileSync("output/runtime/" + file);
    const offset = Math.floor(expected.length / 2);
    const res = await fetch(base + path, {
      redirect: "manual",
      headers: { Range: `bytes=${offset}-${offset + 31}` },
    });
    assert.equal(res.status, 206, path);
    assert.equal(
      res.headers.get("content-range"),
      `bytes ${offset}-${offset + 31}/${expected.length}`,
      path,
    );
    assert.equal(
      res.headers.get("content-type")?.split(";")[0],
      file.endsWith(".mp4") ? "video/mp4" : "audio/mpeg",
      path,
    );
    assert(
      Buffer.from(await res.arrayBuffer()).equals(
        expected.subarray(offset, offset + 32),
      ),
      path,
    );
  }
  console.log(
    "Verified playback ranges for",
    recordings.length,
    "packaged recordings.",
  );
  const policyPath = "/audio/dhs-equity-policy-and-toolkit.mp3";
  const original = readFileSync("output/runtime/public" + policyPath);
  let position = 0;
  while (position < original.length) {
    const response = await fetch(base + policyPath, {
      headers: { Range: "bytes=" + position + "-" },
    });
    assert.equal(response.status, 206);
    const body = Buffer.from(await response.arrayBuffer());
    assert(body.length > 0 && body.length <= 8388608);
    assert(body.equals(original.subarray(position, position + body.length)));
    position += body.length;
  }
  const download = await fetch(base + policyPath);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get("content-length"), null);
  assert(Buffer.from(await download.arrayBuffer()).equals(original));
  console.log("Verified the entire equity policy audio stream and download.");
  for (const [, url] of mediaLinks) {
    const [path, anchor] = url.split("#");
    const res = await fetch(base + path, {
      redirect: "manual",
      headers: { Accept: "text/html" },
    });
    assert.equal(res.status, 200, url);
    const html = await res.text();
    if (anchor)
      assert(html.includes(`id="${anchor}"`), "Missing media section " + url);
    // The avatar videos were retired on 2026-12-20 (docs/RETIRED-AVATAR-VIDEOS.md).
    assert(
      !/one-dsd-welcome|program-walkthrough-dsd\/v1\/video/.test(html),
      "Retired avatar video on " + url,
    );
    if (path === "/audio-library")
      assert(html.includes("<audio"), "Audio player missing");
    if (path.startsWith("/trainings/"))
      assert(html.includes("/media/" + path.split("/")[2]), path);
  }
  console.log("Verified", mediaLinks.length, "Watch and listen destinations.");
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
