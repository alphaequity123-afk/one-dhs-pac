import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";

/**
 * The owner's narrated slide courses (2026-12-22), the same on One DSD and One DHS except for the name in the header.
 * scripts/courses/import-slides.mjs copies them from the finished courses into public/slide-courses/.
 */
export type SlideCourse = { folder: string; title: string; path: string; description: string; links: Array<[label: string, href: string]> };

export const SLIDE_COURSES = {
  humility: {
    folder: "cultural-humility",
    title: "Cultural Humility",
    path: "/learn/cultural-humility",
    description: "Learn to ask what an experience means to someone, check your assumptions and recognize the influence your role carries.",
    links: [],
  },
  toolkit: {
    folder: "equity-analysis-toolkit",
    title: "DHS Equity Analysis Toolkit",
    path: "/learn/equity-toolkit/course",
    description: "Bring equity into your everyday work, with the same six steps on work of your own.",
    links: [["Analysis tool", "/learn/equity-toolkit#analysis-1"], ["Legislative walkthrough", "/learn/equity-toolkit/walkthrough?case=home-access"], ["Practice examples", "/learn/equity-toolkit/resources#situations"], ["Cultural briefs", "/learn/equity-toolkit#briefs"]],
  },
  clas: {
    folder: "national-clas-standards",
    title: "National CLAS Standards",
    path: "/learn/clas/course",
    description: "Follow one ordinary notice from start to finish, and see how the National CLAS Standards help people understand it and act on it.",
    links: [["Curriculum", "/learn/clas/curriculum"]],
  },
  empathy: {
    folder: "ethnocultural-empathy",
    title: "Ethnocultural Empathy",
    path: "/learn/ethnocultural-empathy",
    description: "Understand, and care about, experiences that are not your own, and practise what that sounds like at work.",
    links: [],
  },
} satisfies Record<string, SlideCourse>;

export async function slideCoursePage(course: SlideCourse): Promise<Response> {
  const unit = currentUnit();
  const template = await readFile(join(process.cwd(), "public/slide-courses", course.folder, "page.html"), "utf8");
  const links = [...course.links, ["Ask", "/ask"], ["Learn", "/learn"]]
    .map(([label, href]) => `<a href="${href}"${label === "Analysis tool" ? " data-analysis" : ""}>${label}</a>`).join("");
  const html = template
    .replace("</body>", '<script src="/pac-files.js?v=resource-corner"></script></body>')
    .replace(/<title>[^<]*<\/title>/, `<title>${course.title} · ${unit.short} People, Access and Culture</title>\n  <meta name="description" content="${course.description}">`)
    .replace("{{unit}}", unit.short)
    .replace("{{links}}", `<nav class="site-links" aria-label="${unit.short}">${links}</nav>`)
    .replace("{{menu-links}}", `<nav class="menu-links" aria-label="${unit.short}, more">${links}</nav>`);
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
