import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VOICE_BY_AREA } from "@/lib/voice-areas";

/** Owner rules, 2026-12-20 and 2026-12-21: Kelly is Ask's voice (John is taken off Ask), the owner reads the cultural briefs, Kelly reads the trainings. */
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
    expect(VOICE_BY_AREA).toEqual({ ask: "kelly", briefs: "owner", general: "kelly" });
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

  it("gives Ask to Kelly, live and for read-aloud, through the program's own live voice service", () => {
    const form = read("components/ask-form.tsx");
    expect(form).toMatch(/new AskSpeaker\(.*"ask"/);
    expect(form).not.toMatch(/John/);
    expect(read("components/kelly-live-player.ts")).toContain('export const KELLY_LIVE_ROUTE = "/api/ask/kelly-live";');
    expect(read("components/ask-live.tsx")).not.toMatch(/John|\/api\/ask\/speak|\/api\/ask\/read-aloud/);
    expect(read("components/leadership-read-aloud.tsx")).toMatch(/new KellySpeaker\([\s\S]*?"general"/);
    expect(read("live-relay.cjs")).not.toContain("process.env.LIVE_VOICE_URL");
  });

  it("never answers in another voice when one cannot be reached", () => {
    const speaker = read("components/ask-speech.ts");
    // No second route: the original application's read-aloud (John) is no longer used (owner, 2026-12-21).
    expect(speaker).not.toContain("/api/ask/read-aloud");
    expect(read("proxy.ts")).not.toContain("/api/ask/read-aloud");
    expect(read("app/api/ask/kelly-live/route.ts")).toContain("return refuse(503, VOICE_UNAVAILABLE)");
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
