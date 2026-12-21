import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), notFound: () => { throw new Error("NOT_FOUND"); } }));
import voices from "../lib/racism/voices.json";
import { LESSONS } from "../lib/racism/lessons";
import RacismLesson from "../app/learn/racism-and-antiracism/[id]/page";
import OrganizationalCulture from "../app/learn/leadership/development/organizational-culture-dsd/page";
import AudioLibrary from "../app/audio-library/page";
import { render } from "../lib/essentials/render";
import { views } from "../lib/essentials/content";
import f23 from "../data/audio/F23.json";
import f24 from "../data/audio/F24.json";
import a21 from "../data/audio/A21.json";
import a22 from "../data/audio/A22.json";

/**
 * Owner, 2026-12-20: recordings of a few seconds only ask people for another
 * click. Clips under about 30 seconds have no player; their words are on the
 * page as text. Longer recordings keep their players.
 */
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const words = (s: string) => s.replace(/\s+/g, " ").trim();

describe("Short clips are shown as words, not players", () => {
  it("racism lessons show each colleague's words without a recording", async () => {
    for (const lesson of LESSONS) {
      const html = renderToStaticMarkup(await RacismLesson({ params: Promise.resolve({ id: lesson.id }) }));
      expect(html, lesson.id).not.toContain("/audio/racism-dsd/");
      expect(html, lesson.id).not.toMatch(/<audio\b/);
      expect(html, lesson.id).not.toMatch(/Listen to [^<]*perspective/);
      const voice = voices.find(v => v.id === lesson.id);
      if (voice) expect(text(html), lesson.id).toContain(`${voice.character}: “${voice.text}”`);
    }
  });

  it("the organizational culture conversation keeps one recording and every colleague's words", () => {
    const html = renderToStaticMarkup(OrganizationalCulture());
    expect(html).not.toMatch(/\/audio\/organizational-culture\/c\d\.mp3/);
    expect(html.match(/<audio\b/g)).toHaveLength(1);
    expect(html).toContain('src="/audio/organizational-culture/team-conversation.mp3"');
    for (const name of ["Brian", "LaToya", "Kelly", "John", "Susan", "Robert", "Takoda", "Noor"]) {
      expect(html).toContain(`<h3>${name} · `);
      expect(html).not.toContain(`Listen to ${name}`);
    }
  });

  it("the audio library shows short guidance as text and keeps the longer recordings", () => {
    const html = renderToStaticMarkup(AudioLibrary());
    const guidance = [f23, f24, a21, a22].flatMap(course => course.guidance);
    const short = guidance.filter(item => item.durationSeconds < 30);
    expect(short.map(item => item.id).sort()).toEqual(["A21-geffen-check-in-revised", "A21-geffen-explainer-revised", "F23-revised-explainer"]);
    for (const item of guidance) {
      if (item.durationSeconds < 30) {
        expect(html, item.id).not.toContain(`src="${item.src}"`);
        expect(text(html), item.id).toContain(words(item.text));
      } else {
        expect(html, item.id).toContain(`src="${item.src}"`);
      }
    }
  });

  it("compact pages show the short guided examples as text, and keep the longer films", () => {
    const shortFilms = ["agenda", "booking", "notice", "Contracts", "handoff", "Meetings", "choices", "evidence", "involvement"];
    const longFilms = ["Friday", "Service-hours", "What-Happens-Next"];
    // Owner, 2026-12-21: the 1:13 lead-in film (Communities.mp4, "What happens next?") is removed everywhere.
    expect(views.map(view => render(view)).join("\n")).not.toContain("/brief-video/Communities.mp4");
    const all = views.map(view => render(view)).join("\n");
    for (const film of shortFilms) expect(all, film).not.toContain(`/brief-video/${film}.mp4`);
    for (const film of longFilms) expect(all, film).toContain(`/brief-video/${film}.mp4`);
    expect(all).not.toContain("guided-clip");
    expect(all).not.toMatch(/Watch · \d+ seconds/);
    const examples = [
      ["learn", "Take a minute to consider who had the opportunity to speak."],
      ["learn", "Two people who share a history may want very different things from us."],
      ["work", "If you’re reviewing a contract, take a look at what counts as success."],
      ["areas", "Suppose we try a third choice, “Follow-up requested.”"],
      ["workplace", "There’s another culture in the room, too. Ours."],
      ["topics", "Here’s how I’d get started. Write down the decision in plain language."],
      ["start", "What evidence do we have? We could review a sample of records we’re authorized to use."],
    ] as const;
    // The practice page's second example differs by unit; it is text either way.
    expect(render("practice").split("</main>")[0]).toMatch(/<div class="guided-example"><p class="guided-title">[^<]+<\/p><p>[^<]+<\/p>/);
    for (const [view, sentence] of examples) {
      const main = render(view).split("</main>")[0];
      expect(main, view).toContain(sentence);
      // Owner, 2026-12-21 (calm pages, nothing removed): each example opens from one line that names it.
      const before = main.slice(Math.max(0, main.indexOf(sentence) - 600), main.indexOf(sentence));
      expect(before, view).toMatch(/<details class="guided-open"><summary>(A short example|Watch): [^<]+<\/summary>/);
    }
  });

  it("no longer carries the script that paused clips when their panel closed", () => {
    expect(readFileSync(new URL("../public/essentials/guides.js", import.meta.url), "utf8")).not.toContain("guided-clip");
  });
});
