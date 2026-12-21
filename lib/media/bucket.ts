import { createHash, createHmac } from "node:crypto";

/**
 * Course media live in a private Railway bucket (S3-compatible). Large files (video, audio, images) are served by
 * redirecting the browser to a short-lived presigned URL, so it streams and seeks straight from the bucket; small
 * text files (captions, chapters, transcripts) are read here and returned from this origin.
 *
 * Environment (set on the web service as references to the bucket):
 *   MEDIA_BUCKET_ENDPOINT, MEDIA_BUCKET_NAME, MEDIA_BUCKET_REGION, MEDIA_BUCKET_ACCESS_KEY_ID,
 *   MEDIA_BUCKET_SECRET_ACCESS_KEY, optional MEDIA_BUCKET_URL_STYLE ("virtual" default, or "path").
 */
export type BucketConfig = {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  pathStyle: boolean;
};

export function bucketConfig(env: NodeJS.ProcessEnv = process.env): BucketConfig | null {
  const endpoint = env.MEDIA_BUCKET_ENDPOINT, bucket = env.MEDIA_BUCKET_NAME;
  const accessKeyId = env.MEDIA_BUCKET_ACCESS_KEY_ID, secretAccessKey = env.MEDIA_BUCKET_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { endpoint, bucket, region: env.MEDIA_BUCKET_REGION || "auto", accessKeyId, secretAccessKey,
    pathStyle: env.MEDIA_BUCKET_URL_STYLE === "path" };
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest();
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** Object URL without a query, in the configured URL style. */
export function objectUrl(config: BucketConfig, key: string): URL {
  const url = new URL(config.endpoint);
  const path = key.split("/").map(encode).join("/");
  if (config.pathStyle) url.pathname = `/${config.bucket}/${path}`;
  else { url.hostname = `${config.bucket}.${url.hostname}`; url.pathname = `/${path}`; }
  return url;
}

/** SigV4 query-string presigned GET URL. */
export function presignGet(config: BucketConfig, key: string, expiresSeconds = 3600, now = new Date()): string {
  const url = objectUrl(config, key);
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const scope = `${day}/${config.region}/s3/aws4_request`;
  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(expiresSeconds),
    "X-Amz-SignedHeaders": "host",
  };
  const canonicalQuery = Object.keys(query).sort().map(k => `${encode(k)}=${encode(query[k])}`).join("&");
  const canonical = ["GET", url.pathname, canonicalQuery, `host:${url.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${config.secretAccessKey}`, day), config.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n")).digest("hex");
  url.search = `${canonicalQuery}&X-Amz-Signature=${signature}`;
  return url.toString();
}

/**
 * SigV4 header-signed request (Authorization header), for the copy and verification script, which must send its own
 * Content-Type and metadata with a PUT and read an object's headers with HEAD. Every header passed in `headers` is
 * signed; the payload is sent unsigned, as presignGet does.
 */
export function signedRequest(config: BucketConfig, method: "GET" | "HEAD" | "PUT", key: string,
  headers: Record<string, string> = {}, now = new Date()): { url: string; headers: Record<string, string> } {
  const url = objectUrl(config, key);
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const scope = `${day}/${config.region}/s3/aws4_request`;
  const all: Record<string, string> = { host: url.host, "x-amz-content-sha256": "UNSIGNED-PAYLOAD", "x-amz-date": stamp };
  for (const [name, value] of Object.entries(headers)) all[name.toLowerCase()] = value.trim();
  const names = Object.keys(all).sort();
  const signed = names.join(";");
  const canonical = [method, url.pathname, "", names.map(n => `${n}:${all[n]}\n`).join(""), signed, "UNSIGNED-PAYLOAD"].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${config.secretAccessKey}`, day), config.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n")).digest("hex");
  const sent: Record<string, string> = {};
  for (const name of names) if (name !== "host") sent[name] = all[name];
  sent.authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${signed}, Signature=${signature}`;
  return { url: url.toString(), headers: sent };
}

const KEY = /^[a-z0-9-]+\/v\d+\/(video\.mp4|audio\.mp3|poster\.png|captions\.vtt|transcript\.txt|chapters\.json)$/;

/**
 * The retired One DSD walkthrough video (docs/RETIRED-AVATAR-VIDEOS.md) shows the program owner's name on its
 * title card and slides, so its video, poster, captions, transcript and chapters are no longer served (owner
 * rule, 2026-12-20). Its audio-only recording stays available.
 *
 * The retired One DSD welcome video presents the program owner as an avatar for the whole recording, so it is refused
 * the same way. Its spoken words (data/one-dsd-welcome-transcript.json) do not say the owner's name, so an
 * audio-only welcome recording, if one is exported to the same place, may still be served.
 */
const RETIRED = /^(?:program-walkthrough-dsd|one-dsd-welcome)\/v\d+\/(?!audio\.mp3$)/;

/** Only course media files of the known shapes may be requested. */
export function mediaKey(segments: string[]): string | null {
  const key = segments.join("/");
  return KEY.test(key) && !RETIRED.test(key) ? key : null;
}

export const TEXT_TYPES: Record<string, string> = {
  vtt: "text/vtt; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8",
};
