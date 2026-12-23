import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { APPLICATIONS } from "@/lib/slides/applications";
import { SLIDE_COURSES } from "@/lib/slides/catalog";
import { openSlideFile } from "@/lib/slides/migrate";
import { unitId } from "@/lib/unit";
import { courseData, learnerCopy, playerPage } from "@/scripts/courses/package/slides";

/**
 * A slide course in the slide player, on both applications. The course is a file made for Slide builder
 * (docs/slide-courses/<slug>.slides.json, docs/SLIDE-FORMAT.md), so nothing here reads or writes the database. The
 * player and its files are the site's own (public/slide-player), and a learner's place is kept in their own browser.
 */
export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLIDE_COURSES.some(course => course.slug === slug)) return notFound();
  const opened = openSlideFile(JSON.parse(await readFile(join(process.cwd(), "docs/slide-courses", `${slug}.slides.json`), "utf8")));
  if (!opened.ok) throw new Error(`${slug} is not a slide course that fits the format: ${opened.problems[0]}`);
  const learner = learnerCopy(opened.file.course, () => undefined, item => item.src!, "leave-out");
  const inline = courseData(learner);
  const unit = APPLICATIONS[unitId()];
  // The course is at home here: its links to the application ("/learn") open on this site.
  const html = playerPage({ course: learner, site: { ...unit, address: "" }, scorm: false, assets: "/", data: { inline } })
    .replace("</p></div></header>", `</p><a class="button secondary" href="/learn/slides">All slide courses</a></div></header>`);
  const hash = createHash("sha256").update(inline).digest("base64");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      // The one inline script is the course itself, allowed by its hash.
      "Content-Security-Policy": `default-src 'self'; script-src 'self' 'sha256-${hash}'; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`,
    },
  });
}
