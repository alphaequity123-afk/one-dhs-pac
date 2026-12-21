/**
 * Writes the data the CLAS and intercultural lesson pages read (one-codebase plan, step 9), from a clean export of
 * the original application and a snapshot of what its live pages list.
 *
 *   git -C <original clone> archive origin/main lib/content config/clas-curriculum-media.json \
 *     config/intercultural-curriculum-media.json public/learning/clas-curriculum public/learning/intercultural-curriculum \
 *     | tar -x -C <scratch>
 *   node scripts/learning/import-clas-intercultural.ts --source <scratch> --links <snapshot.json>
 *
 * `--links` is the community and resource lists read from the live /learn/intercultural/curriculum pages (the original
 * resolves them against its database at request time): { index: { communities }, "01": { communities, resources }, ... }.
 *
 * Wording is copied unchanged. The transcripts of the lesson videos and discussions are not retyped: they are the
 * caption files of the approved releases, grouped into sentences, and each source file's SHA-256 is written beside
 * its cues so the tests can bind them to the approved media manifests.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { groupCuesIntoSentences, parseVtt } from "../../lib/clas-curriculum/vtt.ts";

const args = process.argv.slice(2);
const option = (name: string) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const source = option("--source"), linksFile = option("--links");
if (!source || !linksFile) throw new Error("Usage: --source <original export> --links <live snapshot>");

const root = new URL("../../", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(source, path), "utf8");
const json = (path: string) => JSON.parse(read(path));
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const write = (path: string, value: unknown) => {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), JSON.stringify(value, null, 1) + "\n");
};

// CLAS: the curriculum, its practice content, the approved media manifest and the prepared transcript cues.
const clas = json("lib/content/clas-curriculum.json");
write("data/clas-curriculum/curriculum.json", clas);
write("data/clas-curriculum/practice.json", json("lib/content/clas-curriculum-practice.json"));
write("data/clas-curriculum/approved-media.json", json("config/clas-curriculum-media.json"));
const cuesOf = (address: string | null | undefined) => {
  if (!address) return { source: null, sha256: null, cues: [] };
  const text = read("public" + address);
  return { source: address, sha256: sha(text), cues: groupCuesIntoSentences(parseVtt(text)) };
};
const lessons: Record<string, unknown> = {};
for (const module of clas.modules as Array<{ id: string; captions: string; walkthrough?: { captions?: string } }>) {
  const video = cuesOf(module.captions), walkthrough = cuesOf(module.walkthrough?.captions);
  lessons[module.id] = { video: video.cues, walkthrough: walkthrough.cues, sources: [video, walkthrough].filter(item => item.source).map(({ source, sha256 }) => ({ source, sha256 })) };
}
write("data/clas-curriculum/cues.json", { about: "Sentence cues of each CLAS lesson video and discussion, from the caption files of the approved releases (scripts/learning/import-clas-intercultural.ts).", lessons });

// Intercultural: the curriculum, transcripts, released media, approved manifest, and the lists the live pages show.
write("data/intercultural-curriculum/curriculum.json", json("lib/content/intercultural-curriculum.json"));
write("data/intercultural-curriculum/transcripts.json", json("lib/content/intercultural-transcripts.json"));
write("data/intercultural-curriculum/media.json", json("lib/content/intercultural-verified-media.json"));
write("data/intercultural-curriculum/approved-media.json", json("config/intercultural-curriculum-media.json"));

type Listed = { title: string; href: string; paragraphs: string[] };
type Snapshot = Record<string, { communities: Listed[]; resources?: Array<{ title: string; href: string; note?: string }> }>;
const snapshot = JSON.parse(readFileSync(linksFile, "utf8")) as Snapshot;
const connections = json("lib/content/intercultural-community-connections.json") as Record<string, { lesson: number; prompt: string }>;
const DEFERENCE = "We defer to the Office of Indian Affairs and the DHS offices that handle Tribal relations and consultation.";
const communities = snapshot.index.communities.map(item => {
  const id = item.href.replace(/^\/minnesota-communities\//, "");
  const connection = connections[id];
  if (!connection || connection.prompt !== item.paragraphs[0]) throw new Error(`Community ${id} does not match its connection.`);
  return { id, title: item.title, href: item.href, prompt: connection.prompt, lesson: connection.lesson, standingTribalDeference: item.paragraphs.includes(DEFERENCE) };
});
const resources: Record<string, unknown> = {};
for (const [lesson, page] of Object.entries(snapshot)) {
  if (lesson === "index") continue;
  // Each lesson page lists the overview's communities for its own part; stop if the snapshot says otherwise.
  const expected = communities.filter(item => item.lesson === Number(lesson)).map(item => item.href);
  if (JSON.stringify(expected) !== JSON.stringify(page.communities.map(item => item.href))) throw new Error(`Lesson ${lesson} lists other communities.`);
  resources[lesson] = (page.resources ?? []).map(({ title, href, note }) => note ? { title, href, note } : { title, href });
}
write("data/intercultural-curriculum/links.json", { about: "Community briefs and further learning the live intercultural curriculum pages listed on 2026-12-21, in their order.", communities, resources });
console.log(`CLAS: ${clas.modules.length} lessons. Intercultural: ${communities.length} communities, ${Object.keys(resources).length} lesson resource lists.`);
