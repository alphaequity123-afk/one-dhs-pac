/**
 * Older Office files (Word 97–2003 .doc, PowerPoint .ppt, Excel .xls) are compound files, a small file system
 * inside one file. These readers take out the text only, in memory. Owner, 2026-11-30.
 */
const FREE = 0xffffffff, END = 0xfffffffe;

class Compound {
  private sector = 512; private mini = 64; private fat: number[] = []; private miniFat: number[] = [];
  private miniStream: Buffer = Buffer.alloc(0); private cutoff = 4096;
  readonly entries: Array<{ name: string; type: number; start: number; size: number }> = [];
  private buffer: Buffer;
  constructor(buffer: Buffer) {
    this.buffer = buffer;
    if (buffer.length < 512 || buffer.readUInt32LE(0) !== 0xe011cfd0 || buffer.readUInt32LE(4) !== 0xe11ab1a1) throw new Error("not a compound file");
    this.sector = 1 << buffer.readUInt16LE(0x1e); this.mini = 1 << buffer.readUInt16LE(0x20); this.cutoff = buffer.readUInt32LE(0x38);
    const fatSectors: number[] = [];
    for (let i = 0; i < 109; i++) { const s = buffer.readUInt32LE(0x4c + i * 4); if (s !== FREE) fatSectors.push(s); }
    let difat = buffer.readUInt32LE(0x44), guard = 0;
    while (difat !== END && difat !== FREE && guard++ < 10_000) {
      const at = this.offset(difat), per = this.sector / 4 - 1;
      for (let i = 0; i < per; i++) { const s = buffer.readUInt32LE(at + i * 4); if (s !== FREE) fatSectors.push(s); }
      difat = buffer.readUInt32LE(at + per * 4);
    }
    for (const s of fatSectors) { const at = this.offset(s); for (let i = 0; i < this.sector / 4 && at + i * 4 + 4 <= buffer.length; i++) this.fat.push(buffer.readUInt32LE(at + i * 4)); }
    const directory = this.chain(buffer.readUInt32LE(0x30));
    for (let at = 0; at + 128 <= directory.length; at += 128) {
      const length = directory.readUInt16LE(at + 0x40);
      this.entries.push({ name: directory.toString("utf16le", at, at + Math.max(0, length - 2)), type: directory[at + 0x42], start: directory.readUInt32LE(at + 0x74), size: directory.readUInt32LE(at + 0x78) });
    }
    const root = this.entries.find(e => e.type === 5);
    if (root) this.miniStream = this.chain(root.start).subarray(0, root.size);
    const miniFat = this.chain(buffer.readUInt32LE(0x3c));
    for (let i = 0; i + 4 <= miniFat.length; i += 4) this.miniFat.push(miniFat.readUInt32LE(i));
  }
  private offset(sector: number) { return (sector + 1) * this.sector; }
  private chain(start: number, limit = 200 * 1024 * 1024): Buffer {
    const parts: Buffer[] = []; let s = start, total = 0, guard = 0;
    while (s !== END && s !== FREE && s < this.fat.length + 1 && guard++ < 1_000_000 && total < limit) {
      const at = this.offset(s); if (at >= this.buffer.length) break;
      parts.push(this.buffer.subarray(at, at + this.sector)); total += this.sector; s = this.fat[s] ?? END;
    }
    return Buffer.concat(parts);
  }
  stream(name: string): Buffer | null {
    const entry = this.entries.find(e => e.type === 2 && e.name.toLowerCase() === name.toLowerCase());
    if (!entry) return null;
    if (entry.size >= this.cutoff) return this.chain(entry.start).subarray(0, entry.size);
    const parts: Buffer[] = []; let s = entry.start, guard = 0;
    while (s !== END && s !== FREE && guard++ < 1_000_000) { parts.push(this.miniStream.subarray(s * this.mini, (s + 1) * this.mini)); s = this.miniFat[s] ?? END; }
    return Buffer.concat(parts).subarray(0, entry.size);
  }
}

const cp1252 = new TextDecoder("windows-1252");

/** Word 97–2003: the piece table in the table stream says where each run of text sits in the document stream. */
export function readDoc(buffer: Buffer): string {
  const file = new Compound(buffer);
  const word = file.stream("WordDocument");
  if (!word || word.length < 0x1aa) throw new Error("no Word document stream");
  const table = file.stream(word.readUInt16LE(0x0a) & 0x0200 ? "1Table" : "0Table");
  const fcClx = word.readUInt32LE(0x01a2), lcbClx = word.readUInt32LE(0x01a6);
  let text = "";
  if (table && lcbClx && fcClx + lcbClx <= table.length) {
    let at = fcClx;
    while (at < fcClx + lcbClx && table[at] === 0x01) at += 3 + table.readUInt16LE(at + 1);
    if (table[at] === 0x02) {
      const lcb = table.readUInt32LE(at + 1), plc = at + 5, n = Math.floor((lcb - 4) / 12);
      for (let i = 0; i < n; i++) {
        const cpStart = table.readUInt32LE(plc + i * 4), cpEnd = table.readUInt32LE(plc + (i + 1) * 4);
        const fc = table.readUInt32LE(plc + (n + 1) * 4 + i * 8 + 2), count = cpEnd - cpStart;
        if (count <= 0 || count > 50_000_000) continue;
        if (fc & 0x40000000) { const start = (fc & 0x3fffffff) / 2; text += cp1252.decode(word.subarray(start, start + count)); }
        else text += word.toString("utf16le", fc, fc + count * 2);
      }
    }
  }
  if (!text) {
    // A simple file without a piece table keeps its text in one run after the header.
    const start = word.readUInt32LE(0x18), end = word.readUInt32LE(0x1c);
    if (end > start && end <= word.length) text = cp1252.decode(word.subarray(start, end));
  }
  // Field codes between 0x13 and 0x14 are instructions, not text.
  return text.replace(/\u0013[^\u0013\u0014\u0015]*\u0014/g, "").replace(/\u0013[^\u0013\u0015]*\u0015/g, "").replace(/[\u0014\u0015]/g, "")
    .replace(/\u0007/g, "\t").replace(/[\r\u000b\u000c]/g, "\n").replace(/[\u0001-\u0008\u000e-\u001f]/g, "");
}

/** PowerPoint 97–2003: text sits in text atoms inside the presentation stream. */
export function readPpt(buffer: Buffer): string {
  const file = new Compound(buffer);
  const stream = file.stream("PowerPoint Document");
  if (!stream) throw new Error("no PowerPoint stream");
  const out: string[] = [];
  let at = 0;
  while (at + 8 <= stream.length) {
    const ver = stream.readUInt16LE(at) & 0x0f, type = stream.readUInt16LE(at + 2), length = stream.readUInt32LE(at + 4);
    if (ver === 0x0f) { at += 8; continue; }
    if (type === 0x0fa0) out.push(stream.toString("utf16le", at + 8, at + 8 + length));
    else if (type === 0x0fa8) out.push(cp1252.decode(stream.subarray(at + 8, at + 8 + length)));
    at += 8 + length;
  }
  const seen = new Set<string>();
  // Master-slide prompts ("Click to edit Master title style") and outline levels are template text, not content.
  const template = /^(click to (edit|add) .*|(second|third|fourth|fifth|sixth|seventh|eighth|ninth) (outline )?level|outline text format|\*|‹#›)$/i;
  return out.map(t => t.replace(/\r/g, "\n").split("\n").filter(line => !template.test(line.trim())).join("\n").trim())
    .filter(t => t && !seen.has(t) && seen.add(t)).join("\n\n");
}

/** Excel 97–2003: cell records, with text in the shared string table. */
export function readXls(buffer: Buffer): string {
  const file = new Compound(buffer);
  const book = file.stream("Workbook") ?? file.stream("Book");
  if (!book) throw new Error("no workbook stream");
  const records: Array<{ type: number; data: Buffer }> = [];
  for (let at = 0; at + 4 <= book.length;) { const type = book.readUInt16LE(at), length = book.readUInt16LE(at + 2); records.push({ type, data: book.subarray(at + 4, at + 4 + length) }); at += 4 + length; }
  const strings: string[] = [], sheetNames: string[] = [];
  const sheets: Array<Map<number, Map<number, string>>> = [];
  let current: Map<number, Map<number, string>> | null = null;
  const put = (row: number, col: number, value: string) => { if (!current) return; if (!current.has(row)) current.set(row, new Map()); current.get(row)!.set(col, value); };
  const rk = (v: number) => { let n: number; if (v & 2) n = v >> 2; else { const b = Buffer.alloc(8); b.writeUInt32LE(v & 0xfffffffc, 4); n = b.readDoubleLE(0); } return v & 1 ? n / 100 : n; };
  for (let i = 0; i < records.length; i++) {
    const { type, data } = records[i];
    if (type === 0x00fc) {
      // Shared strings can run on into CONTINUE records; each continuation restarts the character width.
      const chunks = [data.subarray(8)]; while (records[i + 1]?.type === 0x003c) chunks.push(records[++i].data);
      let c = 0, p = 0; const total = data.readUInt32LE(4);
      const need = (n: number) => { while (c < chunks.length && p + n > chunks[c].length && p >= chunks[c].length) { c++; p = 0; } };
      const u8 = () => { need(1); return chunks[c]?.[p++] ?? 0; };
      const u16 = () => u8() | (u8() << 8);
      const u32 = () => (u16() | (u16() << 16)) >>> 0;
      for (let s = 0; s < total && c < chunks.length; s++) {
        const cch = u16(); const flags = u8(); let wide = flags & 1;
        const runs = flags & 8 ? u16() : 0, ext = flags & 4 ? u32() : 0;
        let text = "";
        for (let k = 0; k < cch && c < chunks.length; k++) {
          if (p >= chunks[c].length) { c++; p = 0; if (c >= chunks.length) break; wide = chunks[c][p++] & 1; }
          text += wide ? String.fromCharCode(u16()) : cp1252.decode(Buffer.from([u8()]));
        }
        for (let k = 0; k < runs * 4 + ext; k++) u8();
        strings.push(text);
      }
    } else if (type === 0x0085) { const len = data[6], wide = data[7] & 1; sheetNames.push(wide ? data.toString("utf16le", 8, 8 + len * 2) : cp1252.decode(data.subarray(8, 8 + len))); }
    else if (type === 0x0809 && data.readUInt16LE(2) === 0x0010) { current = new Map(); sheets.push(current); }
    else if (type === 0x000a) current = null;
    else if (type === 0x00fd) put(data.readUInt16LE(0), data.readUInt16LE(2), strings[data.readUInt32LE(6)] ?? "");
    else if (type === 0x0203) put(data.readUInt16LE(0), data.readUInt16LE(2), String(data.readDoubleLE(6)));
    else if (type === 0x027e) put(data.readUInt16LE(0), data.readUInt16LE(2), String(rk(data.readUInt32LE(6))));
    else if (type === 0x00bd) { const row = data.readUInt16LE(0), first = data.readUInt16LE(2); for (let k = 0; 4 + k * 6 + 6 <= data.length - 2; k++) put(row, first + k, String(rk(data.readUInt32LE(4 + k * 6 + 2)))); }
    else if (type === 0x0204) { const len = data.readUInt16LE(6), wide = data[8] & 1; put(data.readUInt16LE(0), data.readUInt16LE(2), wide ? data.toString("utf16le", 9, 9 + len * 2) : cp1252.decode(data.subarray(9, 9 + len))); }
  }
  return sheets.map((sheet, index) => {
    const rows = [...sheet.keys()].sort((a, b) => a - b).map(r => { const cells = sheet.get(r)!; const max = Math.max(...cells.keys()); return Array.from({ length: max + 1 }, (_, c) => cells.get(c) ?? "").join("\t"); });
    return `Sheet: ${sheetNames[index] ?? `Sheet ${index + 1}`}\n${rows.join("\n")}`;
  }).join("\n\n");
}
