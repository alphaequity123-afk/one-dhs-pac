/**
 * What an upload is, read from its first bytes (lib/slides/file-types.ts): each kind the Slide builder takes, a text
 * file posing as a picture, a file named as one kind that holds another, and the size limits.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { audioSeconds, checkUpload, keptForm, LIMITS, pictureSize, sniff } from "../lib/slides/file-types";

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
