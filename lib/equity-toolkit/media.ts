/**
 * Equity videos recorded for the original One DSD app. The files are still served by that app (its public /videos
 * folder, reached through the fallback in lib/dsd-zone.ts); they are not yet in this application's media bucket.
 * Before the fallback is switched off they must be copied to the bucket and these paths changed to /media/<key>/v<N>/...
 */
export type EquityVideo = { title: string; runtime: string; src: string; poster: string; captions: string; transcript: string };

export const EQUITY_VIDEOS = {
  outcomeMap: {
    title: "Equity Outcome Map",
    runtime: "7 minutes, 51 seconds",
    src: "/videos/equity-outcome-map/e6de3fb90010/video-1080p.mp4",
    poster: "/videos/equity-outcome-map/e6de3fb90010/poster.png",
    captions: "/videos/equity-outcome-map/e6de3fb90010/captions.vtt",
    transcript: "/videos/equity-outcome-map/e6de3fb90010/transcript.txt",
  },
  dsdExample: {
    title: "People, Access and Culture in Practice: A Disability Services Division Example",
    runtime: "5 minutes, 51 seconds",
    src: "/videos/equity-in-practice/29ce533e4c9a/video-1080p.mp4",
    poster: "/videos/equity-in-practice/29ce533e4c9a/poster.png",
    captions: "/videos/equity-in-practice/29ce533e4c9a/captions.vtt",
    transcript: "/videos/equity-in-practice/29ce533e4c9a/transcript.txt",
  },
  workedExample: {
    title: "Equity Analysis Toolkit: A Worked Example",
    runtime: "4 minutes, 59 seconds",
    src: "/videos/equity-toolkit-worked-example/9049180de5c4/video-1080p.mp4?v=5dc5bb2eee97bf5d",
    poster: "/videos/equity-toolkit-worked-example/9049180de5c4/poster.png?v=35f8802a0e069e2b",
    captions: "/videos/equity-toolkit-worked-example/9049180de5c4/captions.vtt?v=9144bc1b2cd31c15",
    transcript: "/videos/equity-toolkit-worked-example/9049180de5c4/transcript.txt?v=6317fbf2a2138f54",
  },
} satisfies Record<string, EquityVideo>;
