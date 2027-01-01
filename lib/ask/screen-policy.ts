// Ported from the December 2026 private-work change. Pages that show a person's own writing, settings or Ask itself.
const excludedPages = [
  "/ask", "/embedded-tools", "/journal", "/personal-settings", "/work-packets", "/practice-tracks", "/document-review",
  "/manage", "/login", "/owner", "/api", "/equity-review/structural", "/practice/analysis-toolkit",
  "/practice/manual-companion", "/one-dsd/workplace/project-practice/policy-tools", "/my-work",
];

/** Elements whose text never goes to Ask as page context: personal content, Ask itself and anything typed. */
export const PRIVATE_SCREEN = "[data-private], .personal-welcome";

/** Only public pages can supply implicit context. Explicit questions and attachments are separate. */
export function publicScreenPath(path: unknown, search = ""): path is string {
  if (typeof path !== "string" || path.length > 300 || !path.startsWith("/")) return false;
  let decoded: string;
  try { decoded = decodeURIComponent(path).toLowerCase(); } catch { return false; }
  if (/[%?#\\\s\u0000-\u001f]|\/\/|\/\.{1,2}(?:\/|$)/.test(decoded)) return false;
  if (/^\/(?:(?:library|resources)\/)?search(?:\/|$)/.test(decoded)) return false;
  // Do not carry a search term via the page heading, the results, or their labels.
  // Browsing a collection without entering a search is still public.
  if (search && /^\/(?:library|collections|resources|share\/library)(?:\/|$)/.test(decoded)) {
    for (const key of new URLSearchParams(search).keys()) {
      if (/^(?:q|query|search|term|keywords?)$/i.test(key)) return false;
    }
  }
  return !excludedPages.some(page => decoded === page || decoded.startsWith(page + "/"));
}

export const HARD_IDENTIFIER = /\b\d{3}-\d{2}-\d{4}\b|\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b|[\w.+-]+@[\w-]+\.[\w.]+/;
// Older clients stored only the pathname. Reject their result headings too.
const SEARCH_RESULTS = /\b(?:search results for|top matching resources for|no library resources matched)\s*["“'‘]/i;
export function publicScreenText(...parts: (string | undefined)[]) {
  return parts.every(part => part === undefined || (typeof part === "string" && !HARD_IDENTIFIER.test(part) && !SEARCH_RESULTS.test(part)));
}
