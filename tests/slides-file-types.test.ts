/**
 * What an upload is, read from its first bytes (lib/slides/file-types.ts): each kind the Slide builder takes, a text
 * file posing as a picture, a file named as one kind that holds another, and the size limits.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { audioSeconds, checkUpload, keptForm, LIMITS, mayBe, pictureSize, sniff } from "../lib/slides/file-types";
import { box, letters, mp4, numbers } from "./fixtures/slides/mp4";

const file = (path: string) => new Uint8Array(readFileSync(new URL(`../public/${path}`, import.meta.url)));

describe("reading what a file is", () => {
  it("knows pictures, recordings, documents and captions by their contents", () => {
    expect(sniff(file("images/dhs-logo.png"))?.ext).toBe("png");
    expect(sniff(file("images/home/communities.jpg"))?.ext).toBe("jpg");
    expect(sniff(file("images/welcome/opening-dsd.webp"))?.ext).toBe("webp");
    expect(sniff(file("equity-toolkit-additions/audio/karen.mp3"))?.ext).toBe("mp3");
    expect(sniff(file("downloads/leadership/one-dsd-leadership-styles-guide.pdf"))?.ext).toBe("pdf");
    expect(sniff(file("downloads/leadership/one-dsd-leadership-styles-guide.docx"))?.ext).toBe("docx");
    expect(sniff(file("learning-media/leadership-styles/shared/captions.vtt"))?.ext).toBe("vtt");
    expect(sniff(new TextEncoder().encode("1\n00:00:01,000 --> 00:00:02,000\nHello\n"))?.ext).toBe("srt");
    const m4a = new Uint8Array(32); m4a.set(new TextEncoder().encode("\0\0\0\x20ftypM4A "), 0);
    expect(sniff(m4a)?.ext).toBe("m4a");
  });

  it("knows a recording made on a phone that calls itself an MP4, by what is in it, and never takes a film for one", () => {
    const phone = mp4("mp42", "soun");
    expect(checkUpload("Voice 001.m4a", phone)).toEqual({ ok: true, file: { kind: "audio", type: "audio/mp4", ext: "m4a", name: "Voice 001.m4a" } });
    expect([audioSeconds(phone, "audio/mp4"), audioSeconds(mp4("M4A ", "soun"), "audio/mp4")]).toEqual([2.5, 2.5]);
    for (const film of [["vide"], ["soun", "vide"], ["vide", "soun"], []]) expect(checkUpload("Voice 001.m4a", mp4("mp42", ...film)), film.join()).toEqual({ ok: false, reason: "type" });
    // What it is comes last in it, so its start alone does not say, and does not rule it out.
    const start = phone.subarray(0, 4096);
    expect([sniff(start), mayBe("Voice 001.M4A", start), mayBe("Voice 001", start), mayBe("A film.mp4", start), mayBe("Voice 001.mp3", start)]).toEqual([null, "audio", "audio", null, null]);
    expect([mayBe("Plan.docx", letters("PK\u0003\u0004")), mayBe("Voice 001.m4a", letters("Just some words."))]).toEqual(["document", null]);
    // One that was cut short has no length to read, and is not an error.
    expect([audioSeconds(start, "audio/mp4"), audioSeconds(box("moov", box("mvhd", numbers(0, 0))), "audio/mp4")]).toEqual([null, null]);
  });

  it("refuses a text file renamed as a picture, and a file named as another kind", () => {
    expect(checkUpload("photo.jpg", new TextEncoder().encode("Just some words, not a picture."))).toEqual({ ok: false, reason: "type" });
    const named = checkUpload("photo.jpg", file("images/dhs-logo.png"));
    expect(named).toMatchObject({ ok: false, reason: "name" });
    expect(checkUpload("empty.png", new Uint8Array())).toEqual({ ok: false, reason: "empty" });
    expect(checkUpload("script.exe", file("images/dhs-logo.png"))).toEqual({ ok: false, reason: "type" });
    expect(checkUpload("logo.png", file("images/dhs-logo.png"))).toMatchObject({ ok: true, file: { kind: "picture", type: "image/png" } });
  });

  it("refuses a file larger than its kind allows", () => {
    const big = new Uint8Array(LIMITS.captions + 1);
    big.set(new TextEncoder().encode("WEBVTT\n\n"));
    expect(checkUpload("words.vtt", big)).toEqual({ ok: false, reason: "size", kind: "captions" });
    const picture = new Uint8Array(LIMITS.picture + 1);
    picture.set([0xff, 0xd8, 0xff, 0xe0]);
    expect(checkUpload("big.jpg", picture)).toEqual({ ok: false, reason: "size", kind: "picture" });
    expect(LIMITS).toEqual({ picture: 15 * 1048576, audio: 60 * 1048576, captions: 1048576, document: 25 * 1048576 });
  });

  it("reads a picture's size and a recording's length", () => {
    expect(pictureSize(file("images/welcome/opening-dsd.webp"), "image/webp")).toEqual({ width: 1496, height: 825 });
    const png = pictureSize(file("images/dhs-logo.png"), "image/png");
    expect(png!.width).toBeGreaterThan(0);
    const jpeg = pictureSize(file("images/home/communities.jpg"), "image/jpeg");
    expect(jpeg!.width).toBeGreaterThan(0);
    expect(audioSeconds(file("equity-toolkit-additions/audio/karen.mp3"), "audio/mpeg")).toBeGreaterThan(1);
  });

  it("reads the size a phone's photo is seen at, when the phone was held upright", () => {
    const stored = file("images/home/communities.jpg"), flat = pictureSize(stored, "image/jpeg")!;
    expect(flat.width).toBeGreaterThan(flat.height);
    /** The same photo with the note a camera leaves in it: which way up it was held. The numbers are written either way round. */
    const held = (turn: number, little: boolean) => {
      const note = new Uint8Array(36), view = new DataView(note.buffer);
      view.setUint16(0, 0xffe1); view.setUint16(2, 34); note.set(new TextEncoder().encode("Exif\0\0"), 4);
      view.setUint16(10, little ? 0x4949 : 0x4d4d); view.setUint16(12, 42, little); view.setUint32(14, 8, little);
      view.setUint16(18, 1, little); view.setUint16(20, 0x0112, little); view.setUint16(22, 3, little); view.setUint32(24, 1, little); view.setUint16(28, turn, little);
      const photo = new Uint8Array(stored.length + note.length);
      photo.set(stored.subarray(0, 2)); photo.set(note, 2); photo.set(stored.subarray(2), 2 + note.length);
      return pictureSize(photo, "image/jpeg");
    };
    for (const little of [true, false]) {
      for (const turn of [1, 2, 3, 4]) expect(held(turn, little)).toEqual(flat);
      for (const turn of [5, 6, 7, 8]) expect(held(turn, little)).toEqual({ width: flat.height, height: flat.width });
    }
    // A note cut short says nothing.
    expect(pictureSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 12, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49]), "image/jpeg")).toBeNull();
  });

  it("reads an AVIF picture's size, wherever its bytes sit in the memory they were read into", () => {
    expect(pictureSize(file("equity-toolkit-player/photos/lesson-01-1600.avif"), "image/avif")).toEqual({ width: 1600, height: 1067 });
    expect(pictureSize(file("equity-toolkit-player/photos/lesson-01-3840.avif"), "image/avif")).toEqual({ width: 3840, height: 2560 });
    // A file read in pieces is a view some way into a larger block of memory. The numbers are read from the view.
    const picture = file("equity-toolkit-player/photos/lesson-01-1600.avif");
    const block = new Uint8Array(picture.length + 64).fill(0x69);
    block.set(picture, 23);
    expect(pictureSize(block.subarray(23, 23 + picture.length), "image/avif")).toEqual({ width: 1600, height: 1067 });
    expect(pictureSize(new TextEncoder().encode("ispe"), "image/avif")).toBeNull();
    expect(pictureSize(new Uint8Array(), "image/avif")).toBeNull();
  });

  describe("in a page, where Node's Buffer is not there", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("still reads sizes and lengths", () => {
      const avif = file("equity-toolkit-player/photos/lesson-01-1600.avif"), mp3 = file("equity-toolkit-additions/audio/karen.mp3");
      const withBuffer = audioSeconds(mp3, "audio/mpeg");
      vi.stubGlobal("Buffer", undefined);
      const size = pictureSize(avif, "image/avif"), seconds = audioSeconds(mp3, "audio/mpeg");
      const checked = checkUpload("karen.mp3", mp3);
      vi.unstubAllGlobals();
      expect(size).toEqual({ width: 1600, height: 1067 });
      expect(seconds).toBe(withBuffer);
      expect(seconds).toBeGreaterThan(1);
      expect(checked).toMatchObject({ ok: true, file: { kind: "audio", type: "audio/mpeg" } });
    });
  });

  it("keeps SRT captions as WebVTT", () => {
    const srt = new TextEncoder().encode("1\n00:00:01,000 --> 00:00:02,000\nHello\n");
    const kept = keptForm({ kind: "captions", type: "application/x-subrip", ext: "srt", name: "a.srt" }, srt);
    expect(kept.ext).toBe("vtt");
    expect(new TextDecoder().decode(kept.data)).toMatch(/^WEBVTT/);
  });
});
