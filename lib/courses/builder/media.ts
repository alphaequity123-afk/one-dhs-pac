/**
 * The pictures, recordings and documents the application already serves for courses, read from public/ when the
 * builder page is drawn. The builder offers these to choose from. An author's own photographs, recordings and
 * documents are added in the builder and kept inside the course, in the browser and in the course file, never on the
 * server (in-file.ts, components/course-builder/own-files.tsx, docs/COURSE-BUILDER-REFERENCE.md).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Media } from "./checks";

const PLAYER = "equity-toolkit-player";

/** Width and height of an AVIF picture, from its image-size box. */
export function avifSize(data: Buffer): { width: number; height: number } | null {
  let best: { width: number; height: number } | null = null;
  for (let at = data.indexOf("ispe"); at >= 0 && at + 16 <= data.length; at = data.indexOf("ispe", at + 4)) {
    const size = { width: data.readUInt32BE(at + 8), height: data.readUInt32BE(at + 12) };
    if (!best || size.width > best.width) best = size;
  }
  return best;
}

/** Length of an MP3 in seconds, counted from its frame headers (the same count tests/course-format.test.ts makes). */
export function mp3Seconds(data: Buffer): number {
  let at = data.toString("latin1", 0, 3) === "ID3" ? 10 + ((data[6] << 21) | (data[7] << 14) | (data[8] << 7) | data[9]) : 0;
  let seconds = 0;
  while (at + 4 <= data.length) {
    if (data[at] !== 0xff || (data[at + 1] & 0xe0) !== 0xe0) { at++; continue; }
    const v1 = (data[at + 1] >> 3 & 3) === 3;
    const kbps = (v1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[data[at + 2] >> 4];
    const rate = [44100, 48000, 32000][data[at + 2] >> 2 & 3] / (v1 ? 1 : (data[at + 1] >> 3 & 3) === 2 ? 2 : 4);
    if (!kbps || !rate) { at++; continue; }
    const samples = v1 ? 1152 : 576;
    seconds += samples / rate;
    at += Math.floor(samples / 8 * kbps * 1000 / rate) + (data[at + 2] >> 1 & 1);
  }
  return seconds;
}

const list = (root: string, folder: string) => existsSync(join(root, "public", folder)) ? readdirSync(join(root, "public", folder)).sort() : [];

let kept: Media | undefined;
/** The list for the running application, read once: the files in public/ do not change while it runs. */
export function courseMedia(): Media {
  return kept ??= readMedia();
}

export function readMedia(root = process.cwd()): Media {
  const photos: Media["photos"] = [];
  for (const name of list(root, `${PLAYER}/photos`)) {
    const match = /^(.+)-3840\.avif$/.exec(name);
    const size = match && avifSize(readFileSync(join(root, "public", PLAYER, "photos", name)));
    if (match && size) photos.push({ base: `/${PLAYER}/photos/${match[1]}`, ...size });
  }
  const recordings: Media["recordings"] = [];
  for (const folder of ["audio", "media"]) for (const name of list(root, `${PLAYER}/${folder}`)) {
    if (name.endsWith(".mp3")) recordings.push({ src: `/${PLAYER}/${folder}/${name}`, seconds: Math.max(1, Math.round(mp3Seconds(readFileSync(join(root, "public", PLAYER, folder, name))))) });
  }
  const portraits = list(root, `${PLAYER}/images`).flatMap(name => /^C(\d+)\.webp$/.test(name) ? [Number(name.slice(1, -5))] : []).sort((a, b) => a - b);
  const downloads = list(root, `${PLAYER}/downloads`).map(name => `/${PLAYER}/downloads/${name}`);
  return { photos, recordings, portraits, downloads };
}
