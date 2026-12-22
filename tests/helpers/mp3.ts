import { readFileSync } from "node:fs";

/** Length of an MP3 with a constant bit rate, from its first frame header. */
export function mp3Seconds(path: string): number {
  const data = readFileSync(path);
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
