// Only resize public program media. Never touch source files or original downloads.
// Each compact photo is built from its 4K copy in public/images, at up to 3840 pixels wide.
// The page lists every width in srcset, so a phone downloads a small file and a large
// or high-density screen gets the 4K one.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const out = "public/essentials";
await mkdir(out, { recursive: true });

// Banner widths (3:2) and tile widths (400:216). The first width keeps the
// original file name, so earlier links to key.avif and key-small.avif still work.
const HERO_WIDTHS = [888, 1776, 2560, 3840];
const TILE_WIDTHS = [400, 800, 1600, 3840];

// [4K source, tile crop position from 0 (top) to 1 (bottom)].
// The crop positions repeat the framing of the reviewed 400 by 216 tiles.
const photos = {
  team: ["home/people-access-culture-hero-team-4k.jpg", 0],
  plan: ["home/apply-a-tool.upscaled-4k.webp", 0],
  learn: ["home/learn.upscaled-4k.webp", 0],
  community: ["home/communities.upscaled-4k.webp", 0],
  research: ["home/research.upscaled-4k.webp", 1],
  lead: ["home/featured-leadership.4k.webp", 0],
  conversation: ["trainings/assertive-communication.upscaled-4k.webp", 1],
  meeting: [
    "leadership-development/leadership-working-session.upscaled-4k.webp",
    0,
  ],
  board: ["trainings/psychological-safety.upscaled-4k.webp", 0.16],
  group: ["home/water-we-swim-in.upscaled-4k.webp", 0],
  listen: ["trainings/cultural-humility.upscaled-4k.webp", 0],
};

const fileName = (key, width, first) =>
  out + "/" + (width === first ? key : key + "-" + width) + ".avif";

for (const [key, [file, position]] of Object.entries(photos)) {
  const photo = sharp("public/images/" + file);
  for (const width of HERO_WIDTHS) {
    await photo
      .clone()
      .resize(width, Math.round((width * 2) / 3), {
        fit: "cover",
        position: "centre",
      })
      .avif({ quality: width === 888 ? 54 : 56 })
      .toFile(fileName(key, width, 888));
  }
  for (const width of TILE_WIDTHS) {
    const height = Math.round((width * 216) / 400);
    const { info } = await photo
      .clone()
      .resize({ width })
      .toBuffer({ resolveWithObject: true });
    const top = Math.round(position * Math.max(0, info.height - height));
    await photo
      .clone()
      .resize({ width })
      .extract({ left: 0, top, width, height })
      .avif({ quality: width === 400 ? 48 : 52 })
      .toFile(fileName(key + "-small", width, 400));
  }
}
// The logo shows at 340 by 72. The 2x and 3x copies keep it sharp on high-density screens.
for (const [width, suffix] of [
  [340, ""],
  [680, "-2x"],
  [1020, "-3x"],
])
  await sharp("public/images/dhs-logo.png")
    .resize(width)
    .webp({ quality: 94 })
    .toFile(out + "/logo" + suffix + ".webp");
