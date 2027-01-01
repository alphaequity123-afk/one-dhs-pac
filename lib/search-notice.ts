// Public release status only. Never include a person's query or account details.
export function searchNotice(): string {
  return process.env.PAC_LIMITED_SEARCH === "1"
    ? "Ask may return sources only. Search by keyword while 156 passages await indexing."
    : "";
}

export const searchNoticeStyle = {
  backgroundColor: "#fff3ce", color: "#102f4a", borderBottom: "1px solid #99722c",
  padding: ".55rem 1rem", fontSize: "1rem", lineHeight: "1.5", textAlign: "center",
} as const;

export function compactSearchNotice(): string {
  const message = searchNotice();
  if (!message) return "";
  const css = Object.entries(searchNoticeStyle).map(([key, value]) =>
    key.replace(/[A-Z]/g, c => "-" + c.toLowerCase()) + ":" + value
  ).join(";");
  return '<div role="note" aria-label="Search update" class="no-print" style="' + css + '">' + message + '</div>';
}
