import "server-only";
import { inflateRawSync } from "node:zlib";
import { readDoc, readPpt, readXls } from "./read-legacy-office";

/**
 * Reads the text of a document attached to Ask (owner, 2026-11-30): Word, PowerPoint, Excel, PDF, CSV, TSV,
 * plain text, Markdown, RTF, HTML and JSON. Everything runs in memory on this server; nothing is stored.
 * Images, audio and video are not read here.
 */
export class AttachmentError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

const MAX_UNZIPPED = 80 * 1024 * 1024;
const MAX_ENTRIES = 5000;
export const MAX_TEXT = 1_000_000;

type ZipEntry = { name: string; method: number; compressed: number; size: number; offset: number };

/** A small ZIP reader for Office files: central directory, stored or deflated entries, size limits. */
function zipEntries(buffer: Buffer): ZipEntry[] {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new AttachmentError("Ask couldn’t open this Office file. Save a fresh copy and try attaching it again.");
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  if (count > MAX_ENTRIES) throw new AttachmentError("Ask couldn’t read this layout. Try saving the document as a PDF with selectable text.");
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > buffer.length || buffer.readUInt32LE(at) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(at + 10), compressed = buffer.readUInt32LE(at + 20), size = buffer.readUInt32LE(at + 24);
    const nameLength = buffer.readUInt16LE(at + 28), extraLength = buffer.readUInt16LE(at + 30), commentLength = buffer.readUInt16LE(at + 32);
    const offset = buffer.readUInt32LE(at + 42);
    entries.push({ name: buffer.toString("utf8", at + 46, at + 46 + nameLength), method, compressed, size, offset });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function zipRead(buffer: Buffer, entry: ZipEntry, budget: { left: number }): string {
  const at = entry.offset;
  if (at + 30 > buffer.length || buffer.readUInt32LE(at) !== 0x04034b50) return "";
  const start = at + 30 + buffer.readUInt16LE(at + 26) + buffer.readUInt16LE(at + 28);
  const data = buffer.subarray(start, start + entry.compressed);
  if (entry.size > budget.left) throw new AttachmentError("This document is too large to read here. Try attaching just the sections you need.", 413);
  const raw = entry.method === 0 ? data : entry.method === 8 ? inflateRawSync(data, { maxOutputLength: budget.left }) : Buffer.alloc(0);
  budget.left -= raw.length;
  return raw.toString("utf8");
}

const decode = (text: string) => text
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeChar(parseInt(hex, 16))).replace(/&#(\d+);/g, (_, dec) => safeChar(Number(dec)))
  .replace(/&amp;/g, "&");
function safeChar(code: number) { try { return String.fromCodePoint(code); } catch { return ""; } }

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

function wordText(xml: string): string {
  return xml
    .replace(/<w:tab\/>/g, "\t").replace(/<w:(br|cr)[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n").replace(/<\/w:tc>/g, "\t").replace(/<\/w:tr>/g, "\n")
    .replace(/<w:delText[^>]*>[\s\S]*?<\/w:delText>/g, "")
    .replace(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g, (_, t) => `\u0000${t}\u0001`)
    .replace(/<[^>]+>/g, "")
    .replace(/\u0000([\s\S]*?)\u0001/g, (_, t) => decode(t))
    .replace(/\n\t/g, "\t").replace(/\t\n/g, "\n");
}

function drawingText(xml: string): string {
  return xml.replace(/<\/a:p>/g, "\n").replace(/<a:br\/>/g, "\n")
    .replace(/<a:t>([\s\S]*?)<\/a:t>/g, (_, t) => `\u0000${t}\u0001`).replace(/<[^>]+>/g, "")
    .replace(/\u0000([\s\S]*?)\u0001/g, (_, t) => decode(t));
}

function readDocx(buffer: Buffer): string {
  const entries = zipEntries(buffer), budget = { left: MAX_UNZIPPED };
  const parts = entries.filter(e => /^word\/(document|footnotes|endnotes|comments)\.xml$/.test(e.name) || /^word\/(header|footer)\d*\.xml$/.test(e.name));
  const main = parts.find(e => e.name === "word/document.xml");
  if (!main) throw new AttachmentError("Ask couldn’t read this Word file. Save a fresh copy as .docx or PDF and attach it again.", 415);
  const ordered = [main, ...parts.filter(e => e !== main && /footnotes|endnotes|comments/.test(e.name))];
  return ordered.map(e => wordText(zipRead(buffer, e, budget))).join("\n\n");
}

function readPptx(buffer: Buffer): string {
  const entries = zipEntries(buffer), budget = { left: MAX_UNZIPPED };
  const slides = entries.filter(e => /^ppt\/slides\/slide\d+\.xml$/.test(e.name)).sort((a, b) => natural(a.name, b.name));
  if (!slides.length) throw new AttachmentError("Ask couldn’t read this presentation. Save a fresh copy as .pptx or PDF and attach it again.", 415);
  const notes = new Map(entries.filter(e => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(e.name)).map(e => [e.name.match(/(\d+)\.xml$/)![1], e]));
  return slides.map((slide, index) => {
    const number = slide.name.match(/(\d+)\.xml$/)![1];
    const text = drawingText(zipRead(buffer, slide, budget)).trim();
    const note = notes.get(number);
    const noteText = note ? drawingText(zipRead(buffer, note, budget)).replace(/^\s*\d+\s*$/m, "").trim() : "";
    return `Slide ${index + 1}\n${text}${noteText ? `\nSpeaker notes: ${noteText}` : ""}`;
  }).join("\n\n");
}

function readXlsx(buffer: Buffer): string {
  const entries = zipEntries(buffer), budget = { left: MAX_UNZIPPED };
  const find = (name: string) => entries.find(e => e.name === name);
  const shared: string[] = [];
  const sharedEntry = find("xl/sharedStrings.xml");
  if (sharedEntry) for (const item of zipRead(buffer, sharedEntry, budget).matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    shared.push([...item[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(t => decode(t[1])).join(""));
  }
  const workbook = find("xl/workbook.xml");
  const names = workbook ? [...zipRead(buffer, workbook, budget).matchAll(/<sheet [^>]*name="([^"]*)"/g)].map(m => decode(m[1])) : [];
  const sheets = entries.filter(e => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name)).sort((a, b) => natural(a.name, b.name));
  if (!sheets.length) throw new AttachmentError("Ask couldn’t read this spreadsheet. Save a fresh copy as .xlsx or CSV and attach it again.", 415);
  return sheets.map((sheet, index) => {
    const rows = [...zipRead(buffer, sheet, budget).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(row =>
      [...row[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(cell => {
        const type = cell[1].match(/t="([^"]+)"/)?.[1];
        const body = cell[2] ?? "";
        if (type === "inlineStr") return [...body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(t => decode(t[1])).join("");
        const value = decode(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
        return type === "s" ? shared[Number(value)] ?? "" : value;
      }).join("\t").replace(/\t+$/, ""),
    ).filter(Boolean);
    return `Sheet: ${names[index] ?? `Sheet ${index + 1}`}\n${rows.join("\n")}`;
  }).join("\n\n");
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: bytes, useSystemFonts: false, disableFontFace: true, verbosity: 0 });
  const pdf = await task.promise;
  try {
    const pages: string[] = [];
    let length = 0;
    for (let number = 1; number <= pdf.numPages && length < MAX_TEXT; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items as Array<{ str?: string; hasEOL?: boolean }>) { text += (item.str ?? "") + (item.hasEOL ? "\n" : " "); }
      pages.push(text.replace(/[ \t]+\n/g, "\n").trim());
      length += text.length;
      page.cleanup();
    }
    return pages.join("\n\n");
  } finally { await task.destroy().catch(() => undefined); }
}

function readRtf(text: string): string {
  return text.replace(/\\par[d]?/g, "\n").replace(/\\'([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\{\\\*[^{}]*\}/g, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "");
}

function readHtml(text: string): string {
  return decode(text.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<\/(p|div|li|h\d|tr)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "));
}

const IMAGE_OR_MEDIA = /\.(png|jpe?g|gif|webp|heic|bmp|tiff?|svg|mp3|wav|m4a|mp4|mov|webm|avi)$/i;
export const ACCEPTED = ".pdf,.doc,.docx,.dot,.dotx,.ppt,.pptx,.pps,.ppsx,.xls,.xlsx,.xlsm,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json";

export async function readAttachment(name: string, bytes: Uint8Array): Promise<{ title: string; text: string; note?: string }> {
  const lower = name.toLowerCase();
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const title = name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || "Attached document";
  let text: string;
  if (IMAGE_OR_MEDIA.test(lower)) throw new AttachmentError("Ask can read text in Word, PowerPoint, Excel, PDF and text files. For an image, audio or video, describe what you’d like to discuss or attach a transcript.", 415);
  else if (lower.endsWith(".docx") || lower.endsWith(".docm") || lower.endsWith(".dotx")) text = readDocx(buffer);
  else if (lower.endsWith(".pptx") || lower.endsWith(".ppsx") || lower.endsWith(".potx")) text = readPptx(buffer);
  else if (lower.endsWith(".xlsx") || lower.endsWith(".xlsm")) text = readXlsx(buffer);
  else if (lower.endsWith(".pdf")) {
    try { text = await readPdf(bytes.slice()); }
    catch (error) {
      if (error instanceof AttachmentError) throw error;
      const message = error instanceof Error ? error.message : "";
      throw new AttachmentError(/password/i.test(message) ? "This PDF is password-protected. If you can share the text, try a public or de-identified copy." : "This PDF could not be opened. Try saving it again and reattaching it.");
    }
    if (!text.trim()) throw new AttachmentError("This PDF may be a scan. Try a copy with selectable text or a Word document.", 422);
  }
  else if (/\.(doc|dot|ppt|pps|xls)$/.test(lower)) {
    // Older Office files (Word 97–2003 and the like). Some ".doc" files are really newer files or web pages.
    if (buffer.subarray(0, 2).toString("latin1") === "PK") text = lower.endsWith(".doc") || lower.endsWith(".dot") ? readDocx(buffer) : /\.(ppt|pps)$/.test(lower) ? readPptx(buffer) : readXlsx(buffer);
    else if (/^\s*\{\\rtf/.test(buffer.subarray(0, 16).toString("latin1"))) text = readRtf(buffer.toString("latin1"));
    else if (/^\s*</.test(buffer.subarray(0, 64).toString("latin1"))) text = readHtml(buffer.toString("utf8"));
    else {
      try { text = /\.(doc|dot)$/.test(lower) ? readDoc(buffer) : /\.(ppt|pps)$/.test(lower) ? readPpt(buffer) : readXls(buffer); }
      catch { throw new AttachmentError("This file could not be opened. It may be damaged or password-protected. Try saving it again and reattaching it."); }
    }
  }
  else if (lower.endsWith(".rtf")) text = readRtf(buffer.toString("latin1"));
  else if (lower.endsWith(".html") || lower.endsWith(".htm")) text = readHtml(buffer.toString("utf8"));
  else if (/\.(txt|md|csv|tsv|json)$/.test(lower)) text = buffer.toString("utf8").replace(/^﻿/, "");
  else throw new AttachmentError("Try saving a copy in Word, PowerPoint, Excel, PDF or plain text and attaching it again.", 415);

  text = text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) throw new AttachmentError("This file has no readable text. If it's mostly pictures, describe what you'd like to discuss instead.", 422);
  if (text.length > MAX_TEXT) return { title, text: text.slice(0, MAX_TEXT), note: "Ask could only read the first part of this document. If a later section matters, attach that section separately." };
  return { title, text };
}
