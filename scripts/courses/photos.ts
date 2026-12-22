/**
 * Make the web sizes of a course's lesson photographs.
 * Usage: node scripts/courses/photos.ts <folder of 4K originals> <output folder> <name>=<original file> ...
 * Example: node scripts/courses/photos.ts ~/originals public/equity-toolkit-player/photos lesson-01=lesson-01-4k.jpg
 *
 * Each photograph is written as AVIF at every width in PHOTO_WIDTHS and as WebP at every width but the largest (the
 * few browsers without AVIF are older ones on smaller screens). The page chooses between them with srcset and sizes.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { PHOTO_WIDTHS, WEBP_WIDTHS } from "../../lib/courses/schema.ts";

const [originals, output, ...pairs] = process.argv.slice(2);
if (!originals || !output || !pairs.length) throw new Error("Give the originals folder, the output folder and at least one <name>=<file>.");
mkdirSync(output, { recursive: true });
for (const pair of pairs) {
  const [name, file] = pair.split("=");
  for (const width of PHOTO_WIDTHS) {
    const resized = () => sharp(join(originals, file)).resize({ width, withoutEnlargement: true });
    await resized().avif({ quality: 52, effort: 5 }).toFile(join(output, `${name}-${width}.avif`));
    if (WEBP_WIDTHS.includes(width)) await resized().webp({ quality: 78 }).toFile(join(output, `${name}-${width}.webp`));
  }
  console.log(`${name}: ${PHOTO_WIDTHS.join(", ")}`);
}
