import { EQUITY_VIDEOS } from "../equity-toolkit/media";

// The same immutable recordings are used by both sites. Keep the original public URLs.
export const recordings = [
  {
    id: "policy",
    path: "/audio/dhs-equity-policy-and-toolkit.mp3",
    type: "audio/mpeg",
    size: 33546285,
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
  {"id": "local-b963fef914805c","path": "/agency-welcome/what-brings-us-here.mp4","type": "video/mp4","size": 40622985},
  {"id": "local-55c9117f6f3be9","path": "/learning/african-american/media/0cfa4883eb0e6b51ee7d.mp3","type": "audio/mpeg","size": 50054289},
  {"id": "local-2ccf2e04c6a084","path": "/learning/african-american/media/community-full-20c2dc1d15.mp3","type": "audio/mpeg","size": 34971529},
  {"id": "local-6434f7377fff57","path": "/learning/minnesota/media/1a2347a4c48c5ee56446.mp3","type": "audio/mpeg","size": 48816110},
  {"id": "local-0f819418941888","path": "/learning/minnesota/media/38b30518a57198ce0884.mp3","type": "audio/mpeg","size": 58579322},
  {"id": "local-2c76acb7b917c1","path": "/learning/minnesota/media/79ba5518f5f20d9b6117.mp3","type": "audio/mpeg","size": 40782085},
  {"id": "local-9b385bfac4b403","path": "/learning/practice-minnesota/index.html","type": "text/html; charset=utf-8","size": 99406264},
  {"id": "local-d67ff1b6ee5646","path": "/learning/racism-and-anti-racism/Audio/Explore.mp3","type": "audio/mpeg","size": 33836013},
  {"id": "local-92040c31547937","path": "/learning/racism-and-anti-racism/Audio/Racism-and-Anti-Racism.mp3","type": "audio/mpeg","size": 32327469},
  {"id": "local-4cf8eb25f0b001","path": "/learning/racism-and-anti-racism-outcomes/Audio/Explore.mp3","type": "audio/mpeg","size": 33836013},
  {"id": "local-bf81f61beff7b0","path": "/learning/somali/media/1d93c914b2b5f352a4a8.mp3","type": "audio/mpeg","size": 35033709},
  {"id": "local-87925e5ee8a3f1","path": "/learning/somali/media/d866df7cce8aa2ec8fc6.mp3","type": "audio/mpeg","size": 35033709},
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
