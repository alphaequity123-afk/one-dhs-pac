import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Assemble the approved recording from small repository parts and verify its original identity.
const parts = await Promise.all(["01", "02", "03"].map(n => readFile(`data/audio/equity-policy/part-${n}`)));
const audio = Buffer.concat(parts);
const actual = createHash("sha256").update(audio).digest("hex");
const expected = "ab4e89b74fbc3f6b3e9eb3fb556d4e38ad6a00750bf7989a8f8bd999416b8605";
if (actual !== expected) throw new Error("The equity policy recording does not match its approved source.");
await mkdir("public/audio", { recursive: true });
await writeFile("public/audio/dhs-equity-policy-and-toolkit.mp3", audio);
