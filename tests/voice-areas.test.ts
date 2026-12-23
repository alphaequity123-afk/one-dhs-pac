import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VOICE_BY_AREA } from "@/lib/voice-areas";

/** Owner rule, 2026-12-20: John answers Ask, the owner reads the cultural briefs, Kelly reads everything else. */
const read = (path: string) => readFileSync(path, "utf8");
function sources(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, found); else if (/\.tsx?$/.test(name)) found.push(path);
  }
  return found;
}

describe("one voice for each area", () => {
  it("keeps the owner's table", () => {
    expect(VOICE_BY_AREA).toEqual({ ask: "john", briefs: "owner", general: "kelly" });
  });

  it("lets a page name only an area, never a voice", () => {
    const speaker = read("components/ask-speech.ts");
    expect(speaker).toContain("this.voice = VOICE_BY_AREA[area]");
    expect(speaker).toContain("body: JSON.stringify({ text: clean, voice: this.voice })");
    const uses = [...sources("app"), ...sources("components")].flatMap(path => read(path).split("new KellySpeaker(").slice(1).map(rest => ({ path, call: rest.slice(0, 400) })));
    expect(uses.length).toBeGreaterThan(0);
    for (const use of uses) {
      expect(use.call, use.path).toMatch(/"(ask|general)"/);
      expect(use.call.split("\n").slice(0, 6).join("\n"), use.path).not.toMatch(/"(john|kelly|gary|geffen)"/i);
    }
  });

  it("gives Ask to John and other read-aloud to Kelly", () => {
    // Ask's own reader speaks a sentence at a time, and the earlier reader stands behind it: both are John.
    expect(read("components/ask-form.tsx")).toContain("new AskReader(");
    expect(read("components/ask-form.tsx")).not.toContain("new KellySpeaker(");
    expect(read("components/ask-reader.ts")).toMatch(/new KellySpeaker\(.*this\.fail\(\), "ask"/);
    expect(read("components/ask-reader.ts")).not.toContain("speechSynthesis");
    expect(read("lib/ask/john-live-voice.ts")).toContain('if (sound && voice === "john") return reply.body;');
    expect(read("components/leadership-read-aloud.tsx")).toMatch(/new KellySpeaker\([\s\S]*?"general"/);
    const relay = read("live-relay.cjs");
    expect(relay).toContain("john-live-voice");
    expect(relay).not.toContain("process.env.LIVE_VOICE_URL");
  });

  it("never answers in another voice when one cannot be reached", () => {
    const speaker = read("components/ask-speech.ts");
    // Only John has a second route, and it is asked for John by name.
    expect(speaker.match(/fetch\("\/api\/ask\/read-aloud"/g)).toHaveLength(1);
    expect(speaker).toContain('if (this.voice === "john" && !reply.ok');
    const route = read("app/api/ask/speak/route.ts");
    expect(route).toContain('chooseVoice(body?.voice, ["kelly", "john"])');
    expect(route).toContain("john-live-voice");
    expect(route).toContain("kelly-live-voice");
  });

  it("asks each voice service whose voice it is, and refuses a service that names another", () => {
    const route = read("app/api/ask/speak/route.ts");
    // One hosting site had LIVE_VOICE_URL pointed at John's service while the route called it Kelly's.
    expect(route).not.toContain("process.env.LIVE_VOICE_URL");
    expect(route).toContain("process.env.KELLY_VOICE_URL");
    expect(route).toContain('new URL("health", VOICE_URL)');
    expect(route).toContain("if (speaks && speaks !== voice.voice)");
    expect(route).toContain("ask_speak_wrong_voice");
    expect(route).toContain("ask_speak_voice_unconfirmed");
    const check = route.indexOf("if (speaks && speaks !== voice.voice)"), send = route.indexOf("let reply = await fetch(VOICE_URL,");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(send);
  });

  it("reads the cultural briefs only from the owner's recordings", () => {
    const brief = read("components/brief-introduction.tsx");
    expect(brief).toContain("/equity-toolkit-additions/audio/");
    expect(brief).not.toMatch(/KellySpeaker|speechSynthesis|\/api\/ask\//);
    const recorded = JSON.parse(read("data/brief-introductions.json")) as Record<string, unknown>;
    expect(Object.keys(recorded)).toHaveLength(42);
    const page = read("app/r/[slug]/page.tsx");
    expect(page).toContain("BriefIntroduction");
    expect(page).not.toMatch(/LeadershipReadAloud|KellySpeaker/);
    expect(`${page}${brief}${read("public/equity-toolkit-player/app.js")}`).not.toContain("speechSynthesis");
  });
});
