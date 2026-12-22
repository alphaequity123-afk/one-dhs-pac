import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Owner decisions, December 22, 2026, for the Equity Analysis Toolkit course on One DHS (/learn/equity-toolkit):
 * the course says "equity professional" and "manager", never "equity director", "division director" or "senior
 * manager" (the owner's first replacement for "division director", shortened to "manager" the same day);
 * a recording says the words of its transcript; and no standing figures of people are shown beside the lines of the
 * team example, where each speaker's role stays in words. scripts/toolkit/import-player.mjs applies the same decisions
 * when the player is imported again.
 */
const FOLDER = "public/equity-toolkit-player";
const courseSource = readFileSync(`${FOLDER}/course-data.js`, "utf8");
type Line = { role: string; text: string };
type Block = { kind: string; image?: { src: string }; lines?: Line[] } & Record<string, unknown>;
type Clip = { id: string; src: string; seconds: number; transcript: string };
type Lesson = { id: string; title: string; blocks: Block[]; clips: Clip[] };
const COURSE = JSON.parse(courseSource.slice(courseSource.indexOf("{"), courseSource.lastIndexOf("}") + 1)) as { lessons: Lesson[] };

/** Either earlier wording, in any capitals, singular or plural, however the two words are spaced or joined. */
const RETIRED = /(?:equity|division)[\s\u00a0_-]*directors?|senior[\s\u00a0_-]*managers?/i;
const fingerprint = (value: string | Buffer) => createHash("sha256").update(value).digest("hex").slice(0, 16);

/** Every name and every piece of text in the course data, with where it is. */
function everyString(value: unknown, path = "course"): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => everyString(item, `${path}[${index}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => [[`${path} (name)`, key] as [string, string], ...everyString(item, `${path}.${key}`)]);
  return [];
}

describe("the Equity Analysis Toolkit course on One DHS: wording", () => {
  it("has 14 lessons, each with a narration and its transcript", () => {
    expect(COURSE.lessons).toHaveLength(14);
    for (const lesson of COURSE.lessons) {
      expect(lesson.clips.map(clip => clip.id), lesson.id).toEqual(["narration"]);
      expect(lesson.clips[0].transcript.length, lesson.id).toBeGreaterThan(200);
    }
  });

  it('never says "equity director", "division director" or "senior manager", in any capitals', () => {
    for (const phrase of ["equity director", "Equity Directors", "DIVISION DIRECTOR", "division  director", "Division-director", "senior manager", "Senior Managers", "SENIOR  MANAGER"]) expect(phrase).toMatch(RETIRED);
    for (const phrase of ["Program manager", "the manager and the management analyst", "equity professional"]) expect(phrase).not.toMatch(RETIRED);
    expect(courseSource).not.toMatch(RETIRED);
    for (const [where, text] of everyString(COURSE)) expect(text, where).not.toMatch(RETIRED);
  });

  it("keeps both wordings out of the rest of the player: the briefs, their readings, the topics and the page", () => {
    for (const file of ["readings.js", "briefs.js", "topics.js", "index.html", "style.css"]) expect(readFileSync(`${FOLDER}/${file}`, "utf8"), file).not.toMatch(RETIRED);
    expect(readFileSync("browser/equity-toolkit-player/app.ts", "utf8")).not.toMatch(RETIRED);
    for (const file of readdirSync("public/equity-toolkit-additions").filter(name => /\.(js|css)$/.test(name))) expect(readFileSync(`public/equity-toolkit-additions/${file}`, "utf8"), file).not.toMatch(RETIRED);
    expect(readFileSync(`${FOLDER}/readings.js`, "utf8")).toContain("Equity professional or administration steward.");
  });

  it("keeps both wordings out of every recording transcript", () => {
    for (const lesson of COURSE.lessons) for (const clip of lesson.clips) expect(clip.transcript, `${lesson.id} ${clip.id}`).not.toMatch(RETIRED);
  });

  it('says "equity professional" and "manager" where the earlier words stood', () => {
    const lesson10 = COURSE.lessons[9];
    expect(lesson10.title).toBe("Align with your equity professional, before the decision");
    expect(lesson10.clips[0].transcript.startsWith("Align with your equity professional, before the decision.\n\nBefore the decision is final, sit with your administration's equity professional or committee.")).toBe(true);
    expect(lesson10.clips[0].transcript).toContain("Meet your equity professional or committee before the decision is final.");
    expect(courseSource).toContain("A manager wants county visit requests to move from the phone to an online form by October.");
    expect(courseSource).toContain("herself, the manager and the management analyst.");
    const count = (find: string) => courseSource.split(find).length - 1;
    expect([count("Equity professional"), count("equity professional")]).toEqual([4, 12]);
    // "manager" on its own stands only where "division director" stood: five speakers' roles and two sentences. Every
    // other "manager" in the course is the program manager, as before (21 uses).
    const alone = courseSource.match(/(?<![Pp]rogram )\b[Mm]anagers?\b/g) ?? [];
    expect([alone.filter(word => word === "Manager").length, alone.filter(word => word === "manager").length, alone.length]).toEqual([5, 2, 7]);
    expect((courseSource.match(/[Pp]rogram manager/g) ?? []).length).toBe(21);
    expect(count('"role":"Manager"')).toBe(5);
  });

  it("names every speaker of the team example by a role in words", () => {
    const lines = COURSE.lessons.flatMap(lesson => lesson.blocks.filter(block => block.kind === "scenario").flatMap(block => block.lines ?? []));
    expect(lines).toHaveLength(30);
    for (const line of lines) expect(line.role.trim().length > 0 && line.text.trim().length > 0, line.role).toBe(true);
    expect([...new Set(lines.map(line => line.role))].sort()).toEqual(["Budget analyst", "Community engagement specialist", "County services supervisor", "Equity professional", "Management analyst", "Manager", "Program manager"]);
  });
});

describe("the Equity Analysis Toolkit course on One DHS: recordings", () => {
  // Lesson, fingerprint of the transcript on the page, fingerprint of the recording that says those words. Each pair
  // was checked by transcribing the recording (2026-12-22). When a transcript changes, record it again in the same
  // voice (docs/KELLY-READINGS.md), then replace its pair here; do not change one side alone.
  const RECORDED: [number, string, string][] = [
    [1, "7440c8e2ff468699", "1e604d3d1375202a"],
    [2, "43515f2cdfe46b89", "5ce439f1fdf79ec9"],
    [3, "cc016cdcf0f8b45b", "fe8770cc8b3c93f8"],
    [4, "cb9275f7ba179e4e", "ffb280a527d9ec7b"],
    [5, "44284dff6f0f6584", "a958a535653d4b71"],
    [6, "c7188b447e13afd7", "a34620dcd6c57a69"],
    [7, "b7cbacbb996195ad", "d450989525e3887f"],
    [8, "00657e77e33ef272", "ca6b529d3924f65a"],
    [9, "f99f39168996e2a1", "60b102e3a3415799"],
    [10, "6c1771e47bb609a9", "d8b89605f9807bf3"],
    [11, "862b0cfd7a68f79c", "5e6e68b50895f983"],
    [12, "af7ef05c1ef7f320", "39356221e680566b"],
    [13, "2cfcb64297d4f98e", "89ed683160ede3b3"],
    [14, "2ae55b2a9cc5a3f6", "34ac4e056c63dc1e"],
  ];

  it.each(RECORDED)("lesson %i plays the recording of its transcript's exact words", (number, words, audio) => {
    const clip = COURSE.lessons[number - 1].clips[0];
    expect(clip.src).toBe(`/equity-toolkit-player/media/lesson-${number}-narration.mp3`);
    expect(fingerprint(clip.transcript), "the transcript changed; record it again").toBe(words);
    expect(fingerprint(readFileSync(`public${clip.src}`)), "the recording changed; check it against the transcript").toBe(audio);
    expect(clip.seconds).toBeGreaterThan(10);
  });

  it("is imported with the same decisions", () => {
    const script = readFileSync("scripts/toolkit/import-player.mjs", "utf8");
    for (const rule of ['swap(course, "Equity director", "Equity professional", 4)', 'swap(course, "equity director", "equity professional", 12)', 'swap(course, "Division director", "Manager", 5)', 'swap(course, "division director", "manager", 2)']) expect(script).toContain(rule);
    const kept = /file: "lesson-10-narration\.mp3", seconds: (\d+), sha256: "([0-9a-f]{64})", words: "([0-9a-f]{64})"/.exec(script);
    expect(kept, "the import keeps lesson 10's recording").toBeTruthy();
    const clip = COURSE.lessons[9].clips[0];
    expect(Number(kept![1])).toBe(clip.seconds);
    expect(kept![2]).toBe(createHash("sha256").update(readFileSync(`public${clip.src}`)).digest("hex"));
    expect(kept![3]).toBe(createHash("sha256").update(clip.transcript).digest("hex"));
  });
});

describe("the Equity Analysis Toolkit course on One DHS: no standing figures", () => {
  const player = readFileSync("browser/equity-toolkit-player/app.ts", "utf8");

  it("keeps no figure in the course data", () => {
    for (const lesson of COURSE.lessons) for (const block of lesson.blocks) {
      expect("character" in block, `${lesson.id} ${block.kind}`).toBe(false);
      for (const line of block.lines ?? []) expect("cast" in line, `${lesson.id} ${line.role}`).toBe(false);
    }
    expect(courseSource).not.toMatch(/\/images\/cast\/|\/C\d+\.webp/);
  });

  it("draws each line as the speaker's role and words, without a picture", () => {
    expect(player).toContain('<div class="dialogue"><div><strong>${esc(x.role)}</strong>${para(x.text)}</div></div>');
    expect(player).not.toMatch(/images\/C|\.cast\b/);
    // The only pictures the course takes from its images folder are the cover and a lesson's photograph.
    expect(player.split("/equity-toolkit-player/images/")).toHaveLength(3);
    expect(player).toContain('src="/equity-toolkit-player/images/cover.webp"');
    expect(player).toContain(`src="/equity-toolkit-player/images/\${esc(b.image.src.split('/').pop())}" alt="\${esc(b.image.alt)}"`);
  });

  it("serves the cover and every lesson photograph, and no figure pictures", () => {
    const files = readdirSync(`${FOLDER}/images`);
    expect(files.filter(name => /^C\d+\./.test(name))).toEqual([]);
    expect(files).toContain("cover.webp");
    const photographs = COURSE.lessons.flatMap(lesson => lesson.blocks.filter(block => block.kind === "image").map(block => block.image!.src.split("/").pop()!));
    expect(photographs).toHaveLength(13);
    expect(new Set(photographs).size).toBe(13);
    for (const name of photographs) expect(existsSync(`${FOLDER}/images/${name}`), name).toBe(true);
  });
});
