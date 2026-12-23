/**
 * Made-up M4A and MP4 files for the tests: the boxes such a file is made of, with no sound or film a person could play.
 */
const join = (parts: readonly Uint8Array[]) => {
  const made = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((at, part) => { made.set(part, at); return at + part.length; }, 0);
  return made;
};
export const letters = (words: string) => new TextEncoder().encode(words);
export const numbers = (...all: number[]) => { const made = new Uint8Array(all.length * 4), view = new DataView(made.buffer); all.forEach((n, i) => view.setUint32(i * 4, n)); return made; };
/** A box: its size, its four letters, and what it holds. */
export const box = (name: string, ...holds: Uint8Array[]) => join([numbers(holds.reduce((sum, part) => sum + part.length, 8)), letters(name), ...holds]);

/**
 * A file marked with `brand`, as the program that made it marks it ("M4A " on an iPhone, "mp42" on many other phones),
 * with a track for each of `tracks` ("soun" for sound, "vide" for film). Its sound or film comes first; what it is, and
 * how long (25000 parts of 10000 a second), come last. The letters its length is found by are in its sound too.
 */
export const mp4 = (brand: string, ...tracks: string[]) => join([
  box("ftyp", letters(brand), numbers(0), letters("isommp42")),
  box("mdat", new Uint8Array(6000).fill(7), letters("mvhd"), new Uint8Array(400).fill(9)),
  box("moov", box("mvhd", numbers(0, 0, 0, 10_000, 25_000)), ...tracks.map(kind => box("trak", box("mdia", box("hdlr", numbers(0, 0), letters(kind), numbers(0, 0, 0)))))),
]);
