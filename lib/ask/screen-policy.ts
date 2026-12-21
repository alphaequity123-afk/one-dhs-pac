// Ported from the December 2026 private-work change. Pages that show a person's own writing, settings or Ask itself.
const excludedPages = [
  "/ask", "/embedded-tools", "/journal", "/personal-settings", "/work-packets", "/practice-tracks", "/document-review",
  "/manage", "/login", "/owner", "/api", "/equity-review/structural", "/practice/analysis-toolkit",
  "/practice/manual-companion", "/one-dsd/workplace/project-practice/policy-tools", "/my-work",
];

/** Elements whose text never goes to Ask as page context: personal content, Ask itself and anything typed. */
export const PRIVATE_SCREEN = "[data-private], .personal-welcome";

/** Only public pages can supply implicit context. Explicit questions and attachments are separate. */
export function publicScreenPath(path: unknown): path is string {
  if (typeof path !== "string" || path.length > 300 || !path.startsWith("/")) return false;
  let decoded: string;
  try { decoded = decodeURIComponent(path).toLowerCase(); } catch { return false; }
  if (/[%?#\\\s\u0000-\u001f]|\/\/|\/\.{1,2}(?:\/|$)/.test(decoded)) return false;
  return !excludedPages.some(page => decoded === page || decoded.startsWith(page + "/"));
}

export const HARD_IDENTIFIER = /\b\d{3}-\d{2}-\d{4}\b|\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b|[\w.+-]+@[\w-]+\.[\w.]+/;
export function publicScreenText(...parts: (string | undefined)[]) {
  return parts.every(part => part === undefined || (typeof part === "string" && !HARD_IDENTIFIER.test(part)));
}
