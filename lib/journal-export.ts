import { documentToHtml, documentToPlainText } from "./downloads/exporters/text";
import { downloadFileName, paragraph, section, type ResourceDocument } from "./downloads/model";
import { ENTRY_KINDS, journalCopy, type JournalEntry, type NotebookData } from "./private-notebook";
import type { UnitId } from "./unit";

/**
 * A person's own journal as a file, made in their browser from the opened journal. Nothing is sent to a server:
 * the same document model and writers the site uses for its resources run here, on this device.
 */
export type JournalFormat = "docx" | "html" | "txt" | "json";
export const JOURNAL_FORMATS: { id: JournalFormat; label: string }[] = [
  { id: "docx", label: "Word" },
  { id: "html", label: "Web page" },
  { id: "txt", label: "Plain text" },
  { id: "json", label: "Copy to bring back later" },
];

const unitName = (unit: UnitId) => unit === "dsd" ? "One DSD People, Access and Culture" : "One DHS People, Access and Culture";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export function journalDocument(unit: UnitId, entries: JournalEntry[], title = "My journal"): ResourceDocument {
  return {
    title,
    subject: "A personal journal kept in this browser",
    meta: [{ label: "Downloaded", value: day(new Date().toISOString()) }, { label: "Entries", value: String(entries.length) }],
    sections: entries.map(entry => section(entry.title || ENTRY_KINDS[entry.kind], [
      paragraph(`${ENTRY_KINDS[entry.kind]}, ${day(entry.updated)}.${entry.from ? ` From ${entry.from.title}.` : ""}`),
      ...entry.text.split(/\n{2,}/).map(part => part.trim()).filter(Boolean).map(part => paragraph(part)),
    ])),
    attribution: unitName(unit),
    footer: "My journal",
  };
}

export async function journalFile(unit: UnitId, data: NotebookData, format: JournalFormat, entries = data.entries, title?: string): Promise<{ blob: Blob; name: string }> {
  const document = journalDocument(unit, entries, title);
  const base = title ?? "My journal";
  if (format === "json") {
    return { blob: new Blob([journalCopy(unit, { ...data, entries })], { type: "application/json" }), name: downloadFileName(base, "txt").replace(/\.txt$/, ".json") };
  }
  if (format === "html") return { blob: new Blob([documentToHtml(document)], { type: "text/html;charset=utf-8" }), name: downloadFileName(base, "html") };
  if (format === "txt") return { blob: new Blob([documentToPlainText(document)], { type: "text/plain;charset=utf-8" }), name: downloadFileName(base, "txt") };
  const [{ Packer }, { docxDocument }] = await Promise.all([import("docx"), import("./downloads/exporters/docx")]);
  return { blob: await Packer.toBlob(docxDocument(document)), name: downloadFileName(base, "docx") };
}

/** Save a file the browser made, without any network request. */
export function saveFile(file: { blob: Blob; name: string }) {
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
