import { resourceReferences } from "@/lib/kb/resource-references";
import "server-only";
import type { ResourceRow } from "@/lib/kb/resources";
import type { AddedCourse, AddedPart } from "@/lib/kb/added-courses";
import { currentUnit } from "@/lib/unit";
import { bullets, compactSections, heading, paragraph, section, type DocumentBlock, type DocumentSection, type ResourceDocument } from "./model";

/** Turns a reading's plain text into blocks: "## " lines become headings, runs of "- " or "* " lines become lists. */
export function textBlocks(body: string): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];
  for (const chunk of body.split(/\n{2,}/).map(c => c.trim()).filter(Boolean)) {
    const lines = chunk.split("\n").map(l => l.trim()).filter(Boolean);
    const head = /^#{1,4}\s+(.+)$/.exec(lines[0] ?? "");
    if (head) { blocks.push(heading(head[1], 3)); lines.shift(); }
    if (!lines.length) continue;
    if (lines.every(l => /^[-*â€¢]\s+/.test(l))) blocks.push(bullets(lines.map(l => l.replace(/^[-*â€¢]\s+/, ""))));
    else if (lines.every(l => /^\d+[.)]\s+/.test(l))) blocks.push(bullets(lines.map(l => l.replace(/^\d+[.)]\s+/, "")), true));
    else blocks.push(paragraph(lines.join(" ")));
  }
  return blocks;
}

function partSections(p: AddedPart, showTitle: boolean): DocumentSection[] {
  return [
    section(showTitle ? `Part ${p.number}. ${p.title}` : "Key points", [showTitle ? paragraph(p.summary) : null, bullets(p.key_points)]),
    ...p.sections.map(s => section(s.heading, [
      ...s.paragraphs.map(text => paragraph(text)),
      s.teaching ? heading("Questions to ask", 3) : null,
      s.teaching ? bullets(s.teaching.ask) : null,
      s.teaching ? heading("Actions to take", 3) : null,
      s.teaching ? bullets(s.teaching.actions) : null,
      s.teaching?.practice ? heading("Practice situation", 3) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.situation) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.question) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.feedback) : null,
    ])),
  ];
}

/**
 * A downloadable copy of one published page, built from the same wording the page shows.
 * Nothing about the person downloading is included.
 */
export function resourceDocument(resource: ResourceRow, children: { title: string; summary: string }[], added: { course: AddedCourse; part: AddedPart | null } | null, pageUrl: string): ResourceDocument {
  const unit = currentUnit();
  const meta = [
    { label: "From", value: resource.parent_title || resource.collection_title || unit.name },
    ...(resource.outcome_title ? [{ label: "Area", value: resource.outcome_title }] : []),
    { label: "Page", value: pageUrl },
  ];
  let sections: DocumentSection[];
  const sources = resourceReferences(resource, added?.course.sources ?? []).map(source => ({ ...source, ...(source.href?.startsWith("/") ? { href: new URL(source.href, pageUrl).href } : {}) }));
  if (added) {
    const parts = added.part ? [added.part] : added.course.parts;
    sections = parts.flatMap(p => partSections(p, !added.part));
  } else {
    const blocks = textBlocks(resource.body);
    if (blocks[0]?.kind === "paragraph" && resource.summary && blocks[0].runs.map(r => r.text).join("").trim() === resource.summary.trim()) blocks.shift();
    sections = [
      section(undefined, blocks),
      section(resource.kind === "course" ? "Lessons" : "In this resource", children.length ? [bullets(children.map(c => c.summary ? `${c.title}: ${c.summary.slice(0, 220)}` : c.title))] : []),
    ];
  }
  return {
    kicker: unit.name,
    title: resource.title,
    subtitle: resource.summary || undefined,
    meta,
    sections: compactSections(sections),
    sources,
    attribution: `${unit.name}. Copy made from the published page: ${pageUrl}`,
  };
}
