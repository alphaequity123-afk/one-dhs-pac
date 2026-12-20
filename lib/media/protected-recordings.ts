import { EQUITY_VIDEOS } from "../equity-toolkit/media";

// The same immutable recordings are used by both sites. Keep the original public URLs.
export const recordings = [
  {
    id: "policy",
    path: "/audio/dhs-equity-policy-and-toolkit.mp3",
    type: "audio/mpeg",
    size: 33693741,
  },
  {
    id: "outcome-map",
    path: EQUITY_VIDEOS.outcomeMap.src,
    type: "video/mp4",
    size: 51389799,
  },
  {
    id: "division-example",
    path: EQUITY_VIDEOS.dsdExample.src,
    type: "video/mp4",
    size: 36480670,
  },
] as const;
export const chunkSize = 8 * 1024 * 1024;

/**
 * Where the two equity videos are fetched from: the running service's setting or, when the service was started
 * without it, the origin its fallback rewrite was built with (next.config.ts passes that through as
 * PAC_BUILD_ZONE_ORIGIN). Without either, this application has no way to supply them at all.
 */
export function recordingOrigin(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return env.DHS_DSD_ZONE_ORIGIN || process.env.PAC_BUILD_ZONE_ORIGIN || undefined;
}

// The player asks for the next range as needed. Downloads without Range get
// the entire original stream, with no fixed Content-Length.
export function playbackRange(value: string | null, size: number) {
  if (!value) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return undefined;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const stop = match[1] && match[2] ? Number(match[2]) : size - 1;
  if (start >= size || start > stop) return null;
  return { start, end: Math.min(size - 1, stop, start + chunkSize - 1) };
}
