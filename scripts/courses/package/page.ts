/** The one page of a copied course. The player draws every lesson inside it, as it does in the application. */
import type { Course } from "../../../lib/courses/schema.ts";
import { escapeXml as esc } from "./manifest.ts";

/** Whose course it is: the words in the header and the address its links to the application open. */
export type CourseSite = { name: string; organization: string; address: string };

/** `look`: the course has block backgrounds, so the page loads them and their style (course-copy/look.js and look.css). */
export function page({ id, course, site, home, scorm, look = false }: { id: string; course: Course; site: CourseSite; home: string; scorm: boolean; look?: boolean }): string {
  // Ordinary scripts in order, not modules: a browser refuses modules when a page is opened by double-clicking it.
  const scripts = ["course-copy/course-data.js", ...(look ? ["course-copy/look.js"] : []), ...(scorm ? ["course-copy/scorm.js"] : []), "course-copy/copy.js", "equity-toolkit-player/app.js"];
  return `<!doctype html>
<html lang="en" data-course="${esc(id)}" data-site="${esc(site.address)}" data-home="${esc(home)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#003865">
<title>${esc(course.title)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="equity-toolkit-player/style.css">
<link rel="stylesheet" href="equity-toolkit-additions/additions.css">
<link rel="stylesheet" href="course-copy/copy.css">
${look ? '<link rel="stylesheet" href="course-copy/look.css">\n' : ""}</head>
<body>
<a href="#main" class="skip">Skip to content</a>
<header class="dhs-header"><div class="dhs-header__row"><img class="dhs-header__logo" src="equity-toolkit-player/logo-3x.webp" width="340" height="72" alt="Minnesota Department of Human Services"><p class="dhs-header__name"><strong>${esc(site.name)}</strong> ${esc(site.organization)}</p>${scorm ? '<button id="exit-course" hidden>Exit course</button>' : ""}</div></header>
<p id="copy-notice" role="alert" hidden></p>
<main id="main" tabindex="-1"><div id="view"></div></main>
<noscript>Please turn on JavaScript to open the lessons.</noscript>
${scripts.map(src => `<script src="${src}"></script>`).join("\n")}
</body>
</html>
`;
}
