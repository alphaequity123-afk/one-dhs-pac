import { withoutSourceDates } from "@/lib/source-dates";
import { toolkitGuide, toolkitSlug } from "@/lib/equity-toolkit/decision-guide";
import type { NextRequest } from "next/server";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource, publishedChildren, publishedChildrenWithText } from "@/lib/kb/resources";
import { communityBriefFromProgram } from "@/lib/downloads/community-brief";
import { withoutResearchNotes } from "@/lib/kb/research-notes";
import { withoutRetiredLabels } from "@/lib/kb/retired-labels";
import { findAddedCourse } from "@/lib/kb/added-courses";
import { childSections, resourceDocument } from "@/lib/downloads/resource";
import { downloadFileName, downloadFormatDetails, isAnyDownloadFormat, isDownloadFormat, type AnyDownloadFormat, type DownloadFormat, type ResourceDocument } from "@/lib/downloads/model";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function problem(status: number, message: string): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

function attachment(file: Buffer, format: AnyDownloadFormat, title: string, fallback = false): Response {
  const fileName = downloadFileName(title, format);
  const body = new ArrayBuffer(file.byteLength);
  new Uint8Array(body).set(file);
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": downloadFormatDetails(format).contentType,
      "content-disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "content-length": String(file.byteLength),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      ...(fallback ? { "x-download-fallback": format } : {}),
    },
  });
}

/** One exporter per request, so a problem in one format cannot take down the others. */
const BINARY_EXPORTERS: Record<DownloadFormat, () => Promise<(document: ResourceDocument) => Promise<Buffer>>> = {
  docx: () => import("@/lib/downloads/exporters/docx").then(mod => mod.renderDocx),
  xlsx: () => import("@/lib/downloads/exporters/xlsx").then(mod => mod.renderXlsx),
  pptx: () => import("@/lib/downloads/exporters/pptx").then(mod => mod.renderPptx),
  pdf: () => import("@/lib/downloads/exporters/pdf").then(mod => mod.renderPdf),
};

function detail(error: unknown) {
  return error instanceof Error ? { name: error.name.slice(0, 80), message: error.message.slice(0, 400) } : { name: "UnknownError", message: String(error).slice(0, 400) };
}

/** A Word, Excel, PowerPoint, PDF, web page or plain-text copy of one published page. Nothing is recorded about who downloads it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const format = request.nextUrl.searchParams.get("format") ?? "";
  if (!isAnyDownloadFormat(format)) return problem(400, "Choose Word, Excel, PowerPoint, PDF, a web page, or plain text.");
  if (!databaseConfigured()) return problem(503, "This page could not be prepared for download.");
  const loaded = await getPublishedResource(slug);
  if (!loaded) return problem(404, "This page is not available to download.");
  // Community readings download without researchers' notes, as they read on the page (owner decision 2026-11-22).
  const labeled = { ...loaded, title: withoutSourceDates(withoutRetiredLabels(loaded.title)), body: withoutSourceDates(withoutRetiredLabels(loaded.body)), summary: withoutSourceDates(withoutRetiredLabels(loaded.summary)) };
  const resource = loaded.slug.startsWith("community-") ? { ...labeled, body: withoutResearchNotes(labeled.body) } : labeled;
  // Behind the host's proxy the server sees its own internal address; the forwarded host is the one people use.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  const origin = /^[a-z0-9.-]+(:\d+)?$/i.test(host) && !host.startsWith("0.0.0.0") ? `${proto === "http" ? "http" : "https"}://${host}` : request.nextUrl.origin;
  const pageUrl = new URL(`/r/${resource.slug}`, origin).toString();
  // A brief's parts print in full; other pages list their parts with each part's whole summary.
  const children = resource.kind.startsWith("community") ? await publishedChildrenWithText(resource.id) : await publishedChildren(resource.id);
  const fromProgram = resource.kind === "community_brief" ? await communityBriefFromProgram(resource.legacy_href, pageUrl) : null;
  // The brief as the community page lays it out, then this page's own parts (businesses, places, sources) in full.
  const document = resource.slug === toolkitSlug ? toolkitGuide(origin, request.nextUrl.searchParams.get("example")) : fromProgram ? { ...fromProgram, sections: [...fromProgram.sections, ...childSections(children)] } : resourceDocument(resource, children, findAddedCourse(resource.slug), pageUrl);

  const { renderHtml, renderText } = await import("@/lib/downloads/exporters/text");
  if (!isDownloadFormat(format)) return attachment(format === "txt" ? renderText(document) : renderHtml(document), format, document.title);
  try {
    const render = await BINARY_EXPORTERS[format]();
    return attachment(await render(document), format, document.title);
  } catch (error) {
    console.error("download_render_failed", { format, ...detail(error) });
    return attachment(renderHtml(document), "html", document.title, true);
  }
}
