import { publishedCopy } from "@/lib/downloads/published-copy";
import type { NextRequest } from "next/server";
import { downloadFileName, downloadFormatDetails, isAnyDownloadFormat, isDownloadFormat, type AnyDownloadFormat, type DownloadFormat, type ResourceDocument } from "@/lib/downloads/model";
import { pageDocument } from "@/lib/downloads/page-document";
import { currentUnit } from "@/lib/unit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function problem(status: number, message: string): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

const BINARY_EXPORTERS: Record<DownloadFormat, () => Promise<(document: ResourceDocument) => Promise<Buffer>>> = {
  docx: () => import("@/lib/downloads/exporters/docx").then(mod => mod.renderDocx),
  xlsx: () => import("@/lib/downloads/exporters/xlsx").then(mod => mod.renderXlsx),
  pptx: () => import("@/lib/downloads/exporters/pptx").then(mod => mod.renderPptx),
  pdf: () => import("@/lib/downloads/exporters/pdf").then(mod => mod.renderPdf),
};

function attachment(file: Buffer, format: AnyDownloadFormat, title: string): Response {
  const fileName = downloadFileName(title, format);
  const body = new ArrayBuffer(file.byteLength);
  new Uint8Array(body).set(file);
  return new Response(body, { status: 200, headers: {
    "content-type": downloadFormatDetails(format).contentType,
    "content-disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    "content-length": String(file.byteLength),
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  } });
}

/** Only this site's own published pages, by their path. Never another site, an API or a sign-in page. */
function copyablePath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.length > 400) return null;
  const path = value.split("#")[0];
  if (/^\/(?:api|_next|dsd-api|manage|login|owner|share)(?:\/|$|\?)/.test(path) || /[\u0000-\u001f]/.test(path)) return null;
  const u = new URL(path,"http://localhost");
  if(u.pathname!==path.split("?")[0] || /^\/(?:ask|account|login|logout|journal|consultant|personal|settings|admin|auth|profile)(?:\/|$)/i.test(u.pathname))return null;
  return path + (value.match(/#(?:analysis|lesson)-\d+$/)?.[0]??"");
}

/**
 * A Word, PDF, PowerPoint, Excel, web page or plain-text copy of any page on this site, made from the
 * page's own content (owner rule, 2026-12-01). Nothing is recorded about who downloads it.
 */
export async function GET(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format") ?? "";
  if (!isAnyDownloadFormat(format)) return problem(400, "Choose Word, Excel, PowerPoint, PDF, a web page, or plain text.");
  const path = copyablePath(request.nextUrl.searchParams.get("path"));
  if (!path) return problem(400, "This page cannot be copied.");
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  const publicOrigin = /^[a-z0-9.-]+(:\d+)?$/i.test(host) && !host.startsWith("0.0.0.0") ? `${proto === "http" ? "http" : "https"}://${host}` : request.nextUrl.origin;
  // The page is read from this same server, as a visitor would see it.
  const internal = `http://127.0.0.1:${process.env.PORT ?? "3000"}`;
  let document=publishedCopy(path,publicOrigin,currentUnit().name);
  if(!document){
  let html: string;
  try {
    const reply = await fetch(new URL(path, internal), { headers: { accept: "text/html", "x-forwarded-host": host, "x-forwarded-proto": proto, cookie: "pac_welcomed=1" }, redirect: "manual", signal: AbortSignal.timeout(25000), cache: "no-store" });
    if (!reply.ok || !(reply.headers.get("content-type") ?? "").includes("text/html")) return problem(404, "This page is not available to copy.");
    html = await reply.text();
  } catch (error) {
    console.error("page_copy_fetch_failed", error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300));
    return problem(503, "This page could not be prepared for download.");
  }
  document = pageDocument(html, new URL(path, publicOrigin).href, currentUnit().name);
  }
  if (!document) return problem(404, "This page has nothing to copy.");
  const { renderHtml, renderText } = await import("@/lib/downloads/exporters/text");
  if (!isDownloadFormat(format)) return attachment(format === "txt" ? renderText(document) : renderHtml(document), format, document.title);
  try {
    return attachment(await (await BINARY_EXPORTERS[format]())(document), format, document.title);
  } catch (error) {
    console.error("page_copy_render_failed", { format, message: error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300) });
    return attachment(renderHtml(document), "html", document.title);
  }
}
