/**
 * Copies the files the original One DSD application serves (data/media/original-files.json) into this application's
 * media bucket, at `original/<address>`, then verifies every one against what the original serves today.
 *
 * It runs where the bucket credentials are (a temporary Railway service built with scripts/media/copy.Dockerfile),
 * because they are not readable anywhere else. It needs only Node 22.18 or later and no packages.
 *
 *   MEDIA_BUCKET_ENDPOINT, MEDIA_BUCKET_NAME, MEDIA_BUCKET_REGION, MEDIA_BUCKET_ACCESS_KEY_ID,
 *   MEDIA_BUCKET_SECRET_ACCESS_KEY  the 2027 bucket (Railway references to the web service's settings)
 *   ORIGINAL_ORIGIN                  the original application, default https://one-people-access-culture.up.railway.app
 *   COPY_MODE                        "copy" (default: copy, then verify) or "verify" (verify only)
 *   COPY_CONCURRENCY                 files at a time, default 8
 *   COPY_ONLY                        optional address prefix, to copy or verify part of the list
 *   COPY_AFTER                       "exit" (default) or "sleep" (stay up so the logs remain easy to read)
 *
 * Safe to run again: a file already in the bucket with the original's size and type, and a recorded fingerprint, is
 * not downloaded again. Nothing is ever deleted. Each file is fetched exactly as the original answers its address
 * (for a picture with a 4K version, that version), so this application answers the address with the same bytes.
 *
 * Verification, for every address: the bucket object exists; its size and type equal what the original serves now;
 * its stored MD5 equals the bucket's checksum of what it holds (where the bucket reports one); and its recorded
 * SHA-256 is compared with the original release record (a difference there is reported, not failed: the original
 * applies reviewed replacements at build time). The summary is printed and saved in the bucket under
 * original/_reports/.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { bucketConfig, signedRequest, type BucketConfig } from "../../lib/media/bucket.ts";

type Entry = [address: string, bytes: number, sha256: string, servedBytes?: number, servedSha256?: string];
type Live = { status: number; size: number; type: string };
type Problem = { address: string; problem: string; detail?: string };

const PREFIX = "original/";
const config = bucketConfig();
if (!config) throw new Error("The MEDIA_BUCKET_* settings are missing.");
const bucket: BucketConfig = config;
const origin = new URL(process.env.ORIGINAL_ORIGIN || "https://one-people-access-culture.up.railway.app").origin;
const mode = process.env.COPY_MODE === "verify" ? "verify" : "copy";
const concurrency = Math.max(1, Math.min(32, Number(process.env.COPY_CONCURRENCY) || 8));
const only = process.env.COPY_ONLY || "";

const list = JSON.parse(await readFile(new URL("../../data/media/original-files.json", import.meta.url), "utf8")) as { files: Entry[] };
const entries = list.files.filter(([address]) => address.startsWith(only));
const total = entries.length, totalBytes = entries.reduce((sum, e) => sum + (e[3] ?? e[1]), 0);
console.log(`ORIGINAL_COPY start mode=${mode} files=${total} bytes=${totalBytes} origin=${origin} bucket=${bucket.bucket} concurrency=${concurrency}`);

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function retry<T>(label: string, run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await run(); } catch (error) {
      if (attempt >= 5) throw error;
      console.log(`retry ${attempt} ${label}: ${error instanceof Error ? error.message : String(error)}`);
      await sleep(500 * 2 ** attempt);
    }
  }
}

const liveUrl = (address: string) => origin + "/" + address.split("/").map(encodeURIComponent).join("/");
const liveHeaders = { "x-one-dsd-front-door": "1", "accept-encoding": "identity", "user-agent": "one-dhs-media-copy" };

/** What the original answers for an address: status, size and type, without the body. */
async function liveHead(address: string): Promise<Live> {
  return retry("live HEAD " + address, async () => {
    const response = await fetch(liveUrl(address), { method: "HEAD", headers: liveHeaders, redirect: "manual", signal: AbortSignal.timeout(60_000) });
    if (response.status >= 500) throw new Error("original answered " + response.status);
    return { status: response.status, size: Number(response.headers.get("content-length") ?? -1), type: response.headers.get("content-type") ?? "" };
  });
}

/** The bucket's copy: size, type, recorded fingerprints and checksum, or null when it is not there. */
async function bucketHead(key: string) {
  return retry("bucket HEAD " + key, async () => {
    const signed = signedRequest(bucket, "HEAD", key);
    const response = await fetch(signed.url, { method: "HEAD", headers: signed.headers, signal: AbortSignal.timeout(60_000) });
    // Without permission to list, a bucket answers a missing object with 403 rather than 404.
    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) throw new Error("bucket answered " + response.status);
    return {
      size: Number(response.headers.get("content-length") ?? -1),
      type: response.headers.get("content-type") ?? "",
      sha256: response.headers.get("x-amz-meta-sha256") ?? "",
      md5: response.headers.get("x-amz-meta-md5") ?? "",
      etag: (response.headers.get("etag") ?? "").replace(/"/g, ""),
    };
  });
}

async function copyOne(entry: Entry): Promise<"copied" | "present" | Problem> {
  const [address] = entry;
  const key = PREFIX + address;
  const live = await liveHead(address);
  if (live.status !== 200) return { address, problem: "original-not-200", detail: String(live.status) };
  const present = await bucketHead(key);
  if (present && present.size === live.size && present.type === live.type && present.sha256) return "present";
  return retry("copy " + address, async () => {
    const response = await fetch(liveUrl(address), { headers: liveHeaders, redirect: "manual", signal: AbortSignal.timeout(600_000) });
    if (response.status !== 200) { await response.body?.cancel(); throw new Error("original answered " + response.status); }
    const type = response.headers.get("content-type") || "application/octet-stream";
    const body = Buffer.from(await response.arrayBuffer());
    const expected = Number(response.headers.get("content-length") ?? body.length);
    if (body.length !== expected) throw new Error(`short read ${body.length} of ${expected}`);
    const sha256 = createHash("sha256").update(body).digest("hex");
    const md5 = createHash("md5").update(body).digest("hex");
    const signed = signedRequest(bucket, "PUT", key, { "content-type": type, "x-amz-meta-sha256": sha256, "x-amz-meta-md5": md5 });
    const put = await fetch(signed.url, { method: "PUT", headers: { ...signed.headers, "content-length": String(body.length) }, body, signal: AbortSignal.timeout(600_000) });
    if (!put.ok) throw new Error(`bucket PUT ${put.status} ${(await put.text()).slice(0, 200)}`);
    return "copied" as const;
  });
}

async function verifyOne(entry: Entry): Promise<Problem[]> {
  const [address, bytes, sha256, servedBytes, servedSha256] = entry;
  const problems: Problem[] = [];
  const [live, stored] = await Promise.all([liveHead(address), bucketHead(PREFIX + address)]);
  if (!stored) return [{ address, problem: "missing-in-bucket", detail: live.status === 200 ? undefined : "original answers " + live.status }];
  if (live.status !== 200) problems.push({ address, problem: "original-not-200", detail: String(live.status) });
  else {
    if (stored.size !== live.size) problems.push({ address, problem: "size-differs", detail: `bucket ${stored.size}, original ${live.size}` });
    if (stored.type !== live.type) problems.push({ address, problem: "type-differs", detail: `bucket ${stored.type}, original ${live.type}` });
  }
  if (/^[0-9a-f]{32}$/.test(stored.etag) && stored.md5 && stored.etag !== stored.md5) problems.push({ address, problem: "checksum-differs", detail: `etag ${stored.etag}, md5 ${stored.md5}` });
  const recorded = servedSha256 ?? sha256, recordedBytes = servedBytes ?? bytes;
  if (stored.sha256 !== recorded) problems.push({ address, problem: "differs-from-release-record", detail: `served ${stored.size} bytes ${stored.sha256.slice(0, 12)}, record ${recordedBytes} bytes ${recorded.slice(0, 12)}` });
  return problems;
}

async function pool<T>(items: Entry[], work: (entry: Entry) => Promise<T>, done: (entry: Entry, result: T) => void) {
  let next = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < items.length) {
      const entry = items[next++];
      done(entry, await work(entry).catch(error => ({ address: entry[0], problem: "error", detail: error instanceof Error ? error.message : String(error) }) as T));
    }
  }));
}

const started = Date.now();
const counts = { copied: 0, present: 0, copyFailed: 0 };
const copyProblems: Problem[] = [];
if (mode === "copy") {
  let seen = 0;
  await pool(entries, copyOne, (_entry, result) => {
    if (result === "copied") counts.copied++;
    else if (result === "present") counts.present++;
    else { counts.copyFailed++; copyProblems.push(result); console.log("COPY_PROBLEM " + JSON.stringify(result)); }
    if (++seen % 250 === 0 || seen === total) console.log(`ORIGINAL_COPY progress ${seen}/${total} copied=${counts.copied} present=${counts.present} failed=${counts.copyFailed} ${Math.round((Date.now() - started) / 1000)}s`);
  });
}

const problems: Problem[] = [];
let verifiedSeen = 0;
await pool(entries, verifyOne, (_entry, result) => {
  for (const problem of Array.isArray(result) ? result : [result as unknown as Problem]) {
    problems.push(problem);
    console.log("VERIFY_PROBLEM " + JSON.stringify(problem));
  }
  if (++verifiedSeen % 500 === 0 || verifiedSeen === total) console.log(`ORIGINAL_VERIFY progress ${verifiedSeen}/${total} problems=${problems.length}`);
});

const byKind: Record<string, number> = {};
for (const problem of problems) byKind[problem.problem] = (byKind[problem.problem] ?? 0) + 1;
const failing = problems.filter(p => p.problem !== "differs-from-release-record");
const failingAddresses = new Set(failing.map(p => p.address));
const summary = {
  finished: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000), mode, origin, only,
  files: total, bytes: totalBytes, ...counts,
  verified: total - failingAddresses.size, failed: failingAddresses.size, problemsByKind: byKind,
  problems, copyProblems,
};
const reportKey = `${PREFIX}_reports/copy-${summary.finished.replace(/[:.]/g, "-")}.json`;
const report = Buffer.from(JSON.stringify(summary, null, 1));
const signed = signedRequest(bucket, "PUT", reportKey, { "content-type": "application/json" });
const saved = await fetch(signed.url, { method: "PUT", headers: { ...signed.headers, "content-length": String(report.length) }, body: report }).catch(() => null);
const { problems: _p, copyProblems: _c, ...brief } = summary;
console.log("ORIGINAL_COPY_REPORT " + JSON.stringify({ ...brief, report: saved?.ok ? reportKey : "not saved" }));
console.log(failing.length ? `ORIGINAL_COPY_DONE with ${failingAddresses.size} failing addresses` : "ORIGINAL_COPY_DONE all verified");
process.exitCode = failing.length ? 1 : 0;
// Stay up without work, so the run is easy to inspect; the service is deleted when the copy is checked.
if (process.env.COPY_AFTER === "sleep") setInterval(() => undefined, 1 << 30);
