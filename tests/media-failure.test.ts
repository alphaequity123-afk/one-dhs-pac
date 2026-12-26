import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MediaFailure, RECORDING_FAILED } from "../components/media-failure";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");
function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap(name => {
    const path = `${dir}/${name}`;
    return statSync(join(root, path)).isDirectory() ? files(path) : name.endsWith(".tsx") ? [path] : [];
  });
}

describe("A recording that cannot be loaded says so (smoke report, 2026-12-20, bug 1)", () => {
  it("renders the player with a polite status line that is empty until something fails", () => {
    const html = renderToStaticMarkup(createElement(MediaFailure, { transcript: "/words.txt", children: createElement("audio", { controls: true, src: "/a.mp3" }) }));
    expect(html).toContain('<audio controls="" src="/a.mp3"></audio>');
    expect(html).toContain('<p role="status" aria-live="polite" class="media-failure"></p>');
  });
  it("uses one plain message, offers the transcript and a way to try again", () => {
    expect(RECORDING_FAILED).toBe("This recording could not be loaded. Read its transcript, or try again.");
    const source = read("components/media-failure.tsx");
    // Media errors do not bubble: the listener is attached for the capture phase, and covers <source> failures.
    expect(source).toContain('box.addEventListener("error", fail, true)');
    expect(source).toContain("HTMLSourceElement");
    expect(source).toContain("<a href={transcript}>Read the transcript</a>");
    expect(source).toContain(">Try again</button>");
    expect(source).toContain("player.load()");
  });
  it("leaves no audio or video player in a page or component without failure handling", () => {
    const players = [...files("app"), ...files("components")].filter(file => file !== "components/media-failure.tsx" && /<(audio|video)[\s>]/.test(read(file)));
    expect(players).toContain("app/audio-library/page.tsx");
    for (const file of players) expect(/onError=|<MediaFailure/.test(read(file)), `${file} has a player with no failure message`).toBe(true);
    const library = read("app/audio-library/page.tsx");
    expect(library.match(/<audio /g)).toHaveLength(library.match(/<MediaFailure>/g)!.length);
  });
  it("covers the compact pages' recordings too", () => {
    const script = read("public/essentials/guides.js");
    expect(script).toContain('document.addEventListener("error"');
    expect(script).toContain(RECORDING_FAILED);
  });
});
