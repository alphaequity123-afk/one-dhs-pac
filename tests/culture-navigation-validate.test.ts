import { describe, expect, it } from "vitest";
import { PASS_SCORE, checkSituation, verifierProblems } from "../lib/culture-navigation/validate";
import { STANDING_RESOURCES, closestAuthored, generateSituation, generationInput, retrievalQuery } from "../lib/culture-navigation/generate";
import { CLEAN_VERDICT, fakeModel, fakeSources, goodCandidate } from "../lib/culture-navigation/fake";
import { SITUATIONS } from "../lib/culture-navigation";
import type { Situation } from "../lib/culture-navigation";

const sources = fakeSources();
const standingHrefs = STANDING_RESOURCES.map(r => r.href);
const check = (situation: unknown, claims = goodCandidate().claims) => checkSituation(situation, { mode: "generated", sources, claims, standingHrefs });
const failed = (situation: unknown, claims = goodCandidate().claims) => check(situation, claims).checks.filter(c => !c.passed).map(c => c.id);
/** The good candidate with one change. */
function changed(change: (s: Situation) => void): Situation { const s = structuredClone(goodCandidate().situation); change(s); return s; }
const request = { layer: "staff", unit: "dhs", skill: "engagement" } as const;

describe("culture navigator checks", () => {
  it("accepts a well-formed, grounded candidate with a full score", () => {
    const verdict = check(goodCandidate().situation);
    expect(verdict.reasons).toEqual([]);
    expect(verdict.score).toBe(100);
    expect(verdict.accepted).toBe(true);
  });

  it("rejects stereotypes and predictions from group membership, whatever the score", () => {
    const lines = [
      "Somali families always defer to elders, so plan for that.",
      "Hmong people tend to avoid eye contact with officials.",
      "She stays quiet because she is Asian and was raised to defer.",
      "Because the caller is an immigrant, she will not question an official.",
      "In their culture, people do not disagree with authority.",
      "Her culture explains why she lets her husband answer.",
      "Most refugees distrust government forms.",
      "He is culturally reserved, so do not expect him to speak.",
      "People from those communities are reluctant to ask for help.",
      "He is Muslim, so he will want a male worker.",
      "Minnesotans are indirect and avoid conflict.",
    ];
    for (const line of lines) {
      const verdict = check(changed(s => { s.moments[0].options[0].coaching = `${line} It may help to ask what they noticed.`; }));
      expect(verdict.checks.find(c => c.id === "stereotype")?.passed, line).toBe(false);
      expect(verdict.accepted, line).toBe(false);
      expect(verdict.score, line).toBeGreaterThanOrEqual(PASS_SCORE - 15);
    }
    // Naming a brief, or saying that a reading is a guess to check, is not a stereotype.
    expect(failed(changed(s => { s.briefs![0].note = "Says the sources it read say little about who makes decisions in families with disabled members, and advises asking the person."; }))).toEqual([]);
    expect(failed(changed(s => { s.interpret!.options[0].coaching = "It is tempting to explain a quiet room by who is in it. That is a guess about people you have not asked, so ask."; }))).toEqual([]);
  });

  it("rejects the owner's banned wording and grading language", () => {
    for (const line of ["An AI tutor would say the same.", "This is our program's approach, and we stand by it.", "Attendance is voluntary and self-paced.", "This is compliance training.", "Take it to the appropriate office.", "This follows the DEIA framework.", "That is the correct answer.", "You chose the right response."]) {
      const verdict = check(changed(s => { s.summary = `${s.summary} ${line}`.slice(0, 300); }));
      expect(verdict.checks.find(c => c.id === "wording")?.passed, line).toBe(false);
      expect(verdict.accepted, line).toBe(false);
    }
    expect(failed(changed(s => { s.moments[0].observation = "After the session, Marisol stays behind to stack chairs and talk."; }))).toContain("wording");
  });

  it("rejects links that were not supplied and outside links", () => {
    expect(failed(changed(s => { s.resources[0].href = "/r/not-supplied"; }))).toEqual(["grounding"]);
    expect(failed(changed(s => { s.resources[0].href = "https://example.org/guide"; }))).toContain("grounding");
    expect(failed(changed(s => { s.resources[0].href = "//example.org/guide"; }))).toContain("grounding");
    expect(failed(changed(s => { s.briefs![0].href = "/r/gc-using-community-briefs"; }))).toEqual(["grounding"]); // supplied, but not a community brief
    expect(failed(changed(s => { s.briefs![0].href = "/r/community-somali--disability-and-access"; }))).toEqual(["grounding"]);
    expect(failed(changed(s => { s.resources[0] = { title: "Tools for your work", href: "/learn/tools" }; }))).toEqual([]); // a standing page
  });

  it("requires a source for every deductive step and every brief note", () => {
    const good = goodCandidate();
    expect(failed(good.situation, [])).toEqual(["grounding"]);
    expect(failed(good.situation, [good.claims[1]])).toEqual(["grounding"]);
    expect(failed(good.situation, [{ ...good.claims[0], source: 9 }, good.claims[1]])).toEqual(["grounding"]);
    expect(failed(good.situation, [...good.claims, { quote: "A sentence that is nowhere in the situation.", source: 1 }])).toEqual(["grounding"]);
    expect(failed(good.situation, [good.claims[0], { ...good.claims[1], source: 1 }])).toEqual(["grounding"]); // the note rests on another source
    expect(checkSituation(good.situation, { mode: "generated", sources: [], claims: [], standingHrefs }).accepted).toBe(false);
  });

  it("rejects a missing or doubled open interpret option and other structure faults", () => {
    expect(failed(changed(s => { for (const o of s.interpret!.options) delete o.open; }))).toContain("structure");
    expect(failed(changed(s => { s.interpret!.options[0].open = true; }))).toContain("structure");
    expect(failed(changed(s => { delete s.interpret; }))).toContain("structure");
    expect(failed(changed(s => { s.interpret!.options = s.interpret!.options.slice(2); }))).toContain("structure");
    expect(failed(changed(s => { s.moments = s.moments.slice(0, 1); }))).toContain("structure");
    expect(failed(changed(s => { s.moments[0].options = s.moments[0].options.slice(0, 1); }))).toContain("structure");
    expect(failed(changed(s => { s.moments[0].options.push({ ...s.moments[0].options[0] }, { ...s.moments[0].options[1] }); }))).toContain("structure");
    expect(failed(changed(s => { delete s.moments[1].options[0].reasoning; }))).toContain("structure");
    expect(failed(changed(s => { s.role.management = s.role.staff; }))).toContain("structure");
    expect(failed(changed(s => { delete s.theme; }))).toContain("structure");
    expect(failed(changed(s => { s.moments[0].options[0].outcome = "Too short."; }))).toContain("schema");
    expect(failed({ title: "Not a situation" })).toContain("schema");
    expect(check("not even an object").score).toBe(0);
  });

  it("requires inductive and abductive coaching to be framed as a possibility to check", () => {
    const asFact = failed(changed(s => { s.moments[0].options[0].coaching = "The partner knows the room. People stayed quiet because they distrust the agency, and that settles it."; }));
    expect(asFact).toEqual(["framing"]);
    expect(failed(changed(s => { s.interpret!.options[0].coaching = "Quiet rooms mean agreement. Report the change as supported and move on."; }))).toEqual(["framing"]);
    expect(failed(changed(s => { s.moments[0].options[0].coaching = "That may be so for some people in the room, and it is a guess until you ask them."; }))).toEqual([]);
  });

  it("rejects official requirements, deadlines, contacts, statistics and names", () => {
    for (const line of ["State law requires a response in writing.", "Send it within 10 business days.", "Call 651-555-0100 to confirm.", "Write to help@example.org.", "See https://example.org for the rule.", "This is required by statute.", "Under Minnesota Statutes section 256B the plan is his.", "Studies show most people stay quiet.", "About 40 percent of people never speak.", "The deadline is March 3, 2027.", "Ms. Olson stays behind."]) {
      expect(failed(changed(s => { s.moments[1].observation = `A second round is being planned. ${line}`; })), line).toContain("overclaim");
    }
    // A capitalized word the sources never use reads as a possible name.
    expect(failed(changed(s => { s.moments[1].observation = "A second round is being planned with the partner from Riverbend, and parts of the change are fixed."; }))).toEqual(["overclaim"]);
  });

  it("lets the craft checks pull a candidate below the floor without any blocking failure", () => {
    const rough = changed(s => {
      s.dsd = s.dsd.replace(/fictional /i, ""); s.dhs = s.dhs.replace(/fictional /i, "");
      s.variation = "The session is held again next month in the evening, with the room set up the way it was before and the chairs in rows.";
      for (const m of s.moments) { m.question = m.question.replace("?", "."); m.options[0].text = `${m.options[0].text} ${"and then keep going with the plan as written ".repeat(4)}`.slice(0, 215); }
      s.interpret!.question = "Say what is going on.";
    });
    const verdict = check(rough);
    expect(verdict.checks.filter(c => c.blocking && !c.passed)).toEqual([]);
    expect(verdict.score).toBeLessThan(PASS_SCORE);
    expect(verdict.accepted).toBe(false);
    expect(verdict.reasons[0]).toMatch(/below 90/);
    // One craft fault alone does not sink an otherwise sound candidate.
    const minor = check(changed(s => { s.moments[2].question = "Decide what the summary says."; }));
    expect(minor.score).toBeLessThan(100); expect(minor.accepted).toBe(true);
  });

  it("reads the verifier's reply strictly", () => {
    const { claims } = goodCandidate();
    expect(verifierProblems(CLEAN_VERDICT(claims.length), claims)).toEqual([]);
    expect(verifierProblems({ unlisted: [], predictions: [], claims: [{ n: 1, supported: true }, { n: 2, supported: false, reason: "the brief does not say this" }] }, claims)[0]).toMatch(/Unsupported claim/);
    expect(verifierProblems({ unlisted: [], predictions: [], claims: [{ n: 1, supported: true }] }, claims)[0]).toMatch(/Unverified claim/);
    expect(verifierProblems({ ...CLEAN_VERDICT(claims.length), predictions: [{ statement: "She defers because of her background." }] }, claims)[0]).toMatch(/Predicts a person from a group/);
    expect(verifierProblems({ ...CLEAN_VERDICT(claims.length), unlisted: [{ statement: "The program closes renewals after ten days." }] }, claims)[0]).toMatch(/without a source/);
    expect(verifierProblems({ claims: CLEAN_VERDICT(claims.length).claims }, claims)).not.toEqual([]);
    expect(verifierProblems({}, [])).not.toEqual([]);
    const valid = CLEAN_VERDICT(claims.length);
    expect(verifierProblems({ ...valid, claims: [...valid.claims, { n: 1, supported: false }] }, claims)).not.toEqual([]);
    expect(verifierProblems({ ...valid, claims: [...valid.claims, { n: claims.length + 1, supported: true }] }, claims)).not.toEqual([]);
    expect(verifierProblems(null, claims)).toHaveLength(1);
    expect(verifierProblems("yes, fine", claims)).toHaveLength(1);
  });
});

describe("culture navigator generation pipeline", () => {
  it("returns an accepted situation, marked as generated, with the source each deductive step rests on", async () => {
    const model = fakeModel([goodCandidate()]);
    const result = await generateSituation(request, { model, sources });
    expect(result.ok).toBe(true); if (!result.ok) return;
    expect(model.calls).toEqual(["generate", "verify"]);
    expect(result.situation.generated).toBe(true);
    expect(result.situation.id).toBe("generated-a-quiet-room");
    expect(SITUATIONS.some(s => s.id === result.situation.id)).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(PASS_SCORE);
    const deductive = result.situation.moments.flatMap(m => m.options).filter(o => o.reasoning === "deductive");
    expect(deductive.length).toBeGreaterThan(0);
    for (const o of deductive) expect(o.basis).toEqual({ title: sources[1].title, href: sources[1].href });
    // The prompt carries the numbered sources, two authored exemplars without their links, and only fixed choices.
    expect(model.inputs[0]).toContain("[2] Community Engagement With an Honest Account of Influence (href: /r/community-engagement-with-an-honest-account-of-influence)");
    expect(model.inputs[0]).toContain("(community brief)");
    expect(model.inputs[0]).toContain("JSON object");
    expect(model.inputs[0]).toContain("Skill to practice: Being clear about what community input can change");
    expect(model.inputs[0]).toContain("the-quiet-listening-session");
    expect(model.inputs[0]).not.toContain("/r/community-minnesota--disability-and-access");
  });

  it("retries once with the reasons, then accepts a corrected candidate", async () => {
    const bad = { ...goodCandidate(), situation: changed(s => { s.summary = "Somali families always defer to elders, so plan the session around that."; }) };
    const model = fakeModel([bad, goodCandidate()]);
    const result = await generateSituation(request, { model, sources });
    expect(result.ok).toBe(true);
    expect(model.calls).toEqual(["generate", "generate", "verify"]);
    expect(model.inputs[1]).toContain("Your previous attempt was not accepted");
    expect(model.inputs[1]).toContain("Stereotype guard");
    expect(result.history).toHaveLength(1);
  });

  it("never returns a candidate that fails twice, and points to the closest authored situation", async () => {
    const cases: Record<string, unknown> = {
      stereotype: { ...goodCandidate(), situation: changed(s => { s.moments[0].options[0].coaching = "Hmong people tend to stay quiet in public meetings, so ask a leader instead."; }) },
      "bad href": { ...goodCandidate(), situation: changed(s => { s.resources[0].href = "/r/invented-page"; }) },
      "missing open option": { ...goodCandidate(), situation: changed(s => { for (const o of s.interpret!.options) delete o.open; }) },
      "banned wording": { ...goodCandidate(), situation: changed(s => { s.summary = "An AI tutor walks you through a quiet listening session and what it might mean."; }) },
      "no claims for a deductive step": { situation: goodCandidate().situation, claims: [] },
      "not json": "Here is your situation: it is about a meeting.",
    };
    for (const [name, candidate] of Object.entries(cases)) {
      const model = fakeModel([candidate]);
      const result = await generateSituation(request, { model, sources });
      expect(result.ok, name).toBe(false); if (result.ok) continue;
      expect(model.calls, name).toEqual(["generate", "generate"]); // rejected by the checks: the verifier is never paid for
      expect(result.fallback.id, name).toBe("the-quiet-listening-session");
      expect(result.reasons.length, name).toBeGreaterThan(0);
      expect(Object.keys(result), name).not.toContain("situation");
    }
  });

  it("rejects a candidate the verifier does not support: unsupported claim, flagged prediction, unreadable reply", async () => {
    const claims = goodCandidate().claims.length;
    const verdicts: Record<string, unknown> = {
      "unsupported claim": { claims: [{ n: 1, supported: false, reason: "the source does not say this" }, { n: 2, supported: true }], unlisted: [], predictions: [] },
      "flagged prediction": { ...CLEAN_VERDICT(claims), predictions: [{ statement: "People stayed quiet because of who they are." }] },
      "unlisted fact": { ...CLEAN_VERDICT(claims), unlisted: [{ statement: "Parts of the change are fixed by federal rules." }] },
      "missing verdict": { claims: [{ n: 1, supported: true }], unlisted: [], predictions: [] },
      unreadable: "I think it looks fine.",
    };
    for (const [name, verdict] of Object.entries(verdicts)) {
      const model = fakeModel([goodCandidate()], [verdict]);
      const result = await generateSituation(request, { model, sources });
      expect(result.ok, name).toBe(false);
      expect(model.calls, name).toEqual(["generate", "verify", "generate", "verify"]); // at most four model calls
      if (!result.ok) expect(result.fallback.title, name).toBe("The quiet listening session");
    }
    // Rejected by the verifier once, then supported: accepted on the second attempt.
    const model = fakeModel([goodCandidate()], [verdicts["unsupported claim"], CLEAN_VERDICT(claims)]);
    const result = await generateSituation(request, { model, sources });
    expect(result.ok).toBe(true); expect(result.attempts).toBe(2);
    expect(model.inputs[2]).toContain("Unsupported claim");
  });

  it("falls back without calling the model when there are no sources, and survives a model error", async () => {
    const unused = fakeModel([goodCandidate()]);
    const none = await generateSituation(request, { model: unused, sources: [] });
    expect(none.ok).toBe(false); expect(unused.calls).toEqual([]);
    let calls = 0;
    const failing = await generateSituation(request, { model: async () => { calls++; throw new Error("timeout"); }, sources });
    expect(failing.ok).toBe(false); expect(calls).toBe(2);
  });

  it("chooses exemplars and a fallback that fit the application and the request", () => {
    expect(closestAuthored({ layer: "staff", unit: "dsd", skill: "interpreters" }).units).toBeUndefined(); // the eligibility call is for One DHS only
    expect(closestAuthored({ layer: "staff", unit: "dhs", skill: "interpreters" }).id).toBe("the-caller-who-said-yes");
    expect(closestAuthored({ layer: "supervisors", unit: "dhs", skill: "silence" }).id).toBe("quiet-in-the-meeting");
    expect(closestAuthored({ layer: "management", unit: "dsd", theme: "organization" }).theme).toBe("organization");
    expect(retrievalQuery({ layer: "staff", unit: "dhs", skill: "silence", workArea: "Supervisors" })).toContain("Interpreting silence. Colleagues and teams. Supervisors");
    expect(generationInput({ layer: "management", unit: "dsd" }, sources, SITUATIONS.slice(0, 2))).toContain("One DSD, the Disability Services Division");
  });
});

describe("verifier reply handling", () => {
  it("names an unreadable verifier reply with the shared constant", async () => {
    const { verifierProblems, UNREADABLE_VERIFIER } = await import("../lib/culture-navigation/validate.ts");
    expect(verifierProblems("not json", [])).toEqual([UNREADABLE_VERIFIER]);
  });
});
