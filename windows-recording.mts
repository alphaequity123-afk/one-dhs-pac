// What the recordings Windows made say they are, and whether Slide Builder takes them.  node windows-recording.mts <folder>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { boxes } from "../source/lib/courses/builder/in-file.ts";
import { audioSeconds, checkUpload } from "../source/lib/slides/file-types.ts";
let failed = 0, seen = 0;
for (const name of readdirSync(process.argv[2]).filter(one => one.endsWith(".m4a"))) {
  const data = new Uint8Array(readFileSync(join(process.argv[2], name))), checked = checkUpload(name, data);
  console.log(name, `marked “${String.fromCharCode(...data.subarray(8, 12))}”, with ${String.fromCharCode(...data.subarray(16, new DataView(data.buffer, data.byteOffset).getUint32(0)))};`, [...boxes(data)].map(box => `${box.name} ${box.to - box.from}`).join(", "));
  console.log("  taken:", JSON.stringify(checked), "seconds:", audioSeconds(data, "audio/mp4"));
  seen++;
  if (!checked.ok) failed = 1;
}
if (!seen) { console.log("Windows made no recording."); failed = 1; }
process.exit(failed);
