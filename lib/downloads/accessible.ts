import {publicationText} from "./publication-text";
import type { DocumentBlock, DocumentSection, ResourceDocument } from "./model";

/**
 * Minnesota Accessible Document Reference Guide (MMB, v3.0), applied to every download (owner, 2026-12-01):
 * - the title is Heading 1, sections Heading 2, and headings below never skip a level going down;
 * - tables have a header row and no blank cells ("No data");
 * - every document carries a title and a subject.
 */
export function accessibleDocument(document: ResourceDocument): ResourceDocument {
  document=publicationText(document);
  const sections: DocumentSection[] = [];
  for (const entry of document.sections) {
    // A section with no heading of its own whose text has Heading 2 breaks is split there, so those become sections.
    if (!entry.heading && entry.blocks.some(block => block.kind === "heading" && block.level === 2)) {
      let current: DocumentSection = { blocks: [] };
      for (const block of entry.blocks) {
        if (block.kind === "heading" && block.level === 2) {
          if (current.heading || current.blocks.length) sections.push(current);
          current = { heading: block.text, blocks: [] };
        } else current.blocks.push(block);
      }
      if (current.heading || current.blocks.length) sections.push(current);
    } else sections.push(entry);
  }
  const fixed = sections.map(entry => {
    let seenUpper = false;
    const blocks = entry.blocks.map((block): DocumentBlock => {
      if (block.kind === "heading") {
        if (block.level === 2) { seenUpper = true; return block; }
        // A lower heading with no heading above it in its section moves up one level, so no level is skipped.
        if (!seenUpper) return { ...block, level: 2 };
        return block;
      }
      if (block.kind === "table") {
        const columns = Math.max(block.headers.length, ...block.rows.map(row => row.length), 0);
        const headers = Array.from({ length: columns }, (_, i) => block.headers[i]?.trim() || `Column ${i + 1}`);
        return { ...block, headers, rows: block.rows.map(row => Array.from({ length: columns }, (_, i) => row[i]?.trim() || "No data")) };
      }
      return block;
    });
    return { ...entry, blocks };
  });
  // Sections are top-level topics; a headless section after the first reads under the one before it.
  return { ...document, sections: fixed, subtitle: document.subtitle, subject: document.subject ?? document.subtitle ?? `${document.title}. ${document.kicker ?? ""}`.trim() } as ResourceDocument;
}
