/**
 * Sentences for a person made from lines that name a course's files. The code the applications share says a kept file
 * by the name the course has for it, which is made of its bytes ("bucket:<sha256>.mp3"). A person knows it by the
 * name it had when they added it, or by where they put it.
 *
 * What is quoted can come from a course a stranger wrote. These are text, and are to be shown as text.
 */
import { aKind, OWN_FILE, shownEntry, tidy } from "../../../lib/slides/course-file";
import { allSlides } from "../../../lib/slides/draft";
import type { MediaItem, SlideCourse } from "../../../lib/slides/schema";

/**
 * Lines as one piece of text: a sentence stays as it is; what a line ending in a colon lists follows it, with a comma
 * between names and a full stop at the end.
 */
export function inOne(lines: readonly string[]): string {
  return lines.map((line, at) => {
    if (/[.:…]$/.test(line)) return line;
    const next = lines[at + 1];
    return `${line}${next === undefined || next.endsWith(":") || /^And [\d,]+ more\.$/.test(next) ? "." : ","}`;
  }).join(" ");
}

const quoted = (title: string) => `“${tidy(title, 120)}”`;
/** The packager's words for a captions file it cannot use: the name the course has for it, and the id of its place in the course. */
const CAPTIONS = /^The captions file (bucket:\S+) for \S+ /;

/**
 * What a person calls each file added to a course: the title it has in Course media or among the downloads; without
 * one, what kind of file it is and the slide it is on.
 */
export function fileNames(course: SlideCourse) {
  const added = new Map<string, MediaItem[]>();
  for (const item of course.media) if (item.src && OWN_FILE.test(item.src)) added.set(item.src, [...added.get(item.src) ?? [], item]);
  const of = (src: string): string => {
    const items = added.get(src);
    if (!items) return tidy(src, 120);
    const title = items.find(item => item.title)?.title ?? course.downloads.find(entry => items.some(item => item.id === entry.media))?.title;
    if (title) return quoted(title);
    const slide = allSlides(course).find(({ objects, panels, narration }) => { const text = JSON.stringify({ objects, panels, narration }); return items.some(item => text.includes(`"${item.id}"`)); });
    return `${aKind(items[0].kind)} ${slide ? `on the slide ${quoted(slide.title)}` : "in Course media"}`;
  };
  return {
    of,
    /** The same lines, with each file said as a person knows it. */
    in: (lines: readonly string[]): string[] => lines.map(line => {
      let said = line.replace(CAPTIONS, "$1 ");
      for (const src of added.keys()) for (const name of [src, shownEntry(`media/${src.slice("bucket:".length)}`)]) {
        if (said === name) return of(src);
        if (!said.includes(name)) continue;
        const words = of(src);
        said = said.startsWith(name) ? `${words[0].toUpperCase()}${words.slice(1)}${said.slice(name.length)}` : said.replace(name, () => words);
      }
      return said;
    }),
  };
}
