// Writes the course's packages with each site's own header: the web copy and the SCORM 1.2 zip for One DSD (the same
// files the slide builder's own export writes) and for One DHS (the same packager, given the One DHS header).
// Usage: node export.mjs <course.slides.json> <out folder>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const R = "/home/user/ch-slides";
const { playerEntries, readSlideFile, SITE } = await import(`${R}/scripts/slides/page.ts`);
const { zip } = await import(`${R}/scripts/courses/package/zip.ts`);
const { NODE_ZIP } = await import(`${R}/scripts/courses/export.ts`);
const { packageNames } = await import(`${R}/scripts/courses/package/slides.ts`);
const [source, out] = process.argv.slice(2);
const file = readSlideFile(source), names = packageNames(file.course);
const sites = {
  "one-dsd": SITE,
  "one-dhs": { name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" },
};
for (const [folder, site] of Object.entries(sites)) {
  mkdirSync(join(out, folder), { recursive: true });
  for (const scorm of [false, true]) {
    const entries = playerEntries(file, { scorm, site });
    const data = zip([...entries], NODE_ZIP), path = join(out, folder, scorm ? names.scorm : names.web);
    writeFileSync(path, data);
    console.log(`${path}: ${entries.length} files, ${data.length} bytes (${(data.length / 1048576).toFixed(1)} MB), unpacked ${(entries.reduce((n, e) => n + e.data.length, 0) / 1048576).toFixed(1)} MB`);
  }
}
