/**
 * The approved landing picture is 3840 pixels wide. A phone used to download all of it (449 kB), as the welcome
 * video's still on One DSD and as the landing picture on One DHS. It is now requested through the image resizer:
 * 1200 pixels by default, with the full size for screens that can show it (components/dsd-welcome-video.tsx,
 * browser/essentials/app.ts and lib/essentials/render.ts). The picture itself is unchanged.
 */
export const POSTER_WIDTH = 1200;
export const POSTER_LARGE_WIDTH = 3840;
/** Device pixels above which the full-size still is worth fetching. */
export const POSTER_LARGE_FROM = 1400;

export function posterUrl(src: string, width: number = POSTER_WIDTH): string {
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}

/** The same picture at the widths the image resizer offers, for a picture that should fit the screen it is shown on. */
export function resizedSet(src: string, widths: number[] = [640, 1200, 1920, POSTER_LARGE_WIDTH]): string {
  return widths.map(width => `${posterUrl(src, width)} ${width}w`).join(", ");
}
