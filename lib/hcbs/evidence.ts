import type { RetrievedPassage } from "../ask/retrieve";
import { EQUITY_QUESTIONS, FRONT_DOOR, HCBS_PAGES, POLICY_TOOLS, WAIVER_REIMAGINE, plainHcbsText, type HcbsPageSlug } from "./pages";

/**
 * The HCBS pages as evidence for Ask and search (GAPS item 8, December 21, 2026).
 *
 * Ask answered HCBS policy-change questions with general toolkit steps and never pointed to the application's own HCBS
 * tools. When a question is about changing a waiver, rate, limit or other HCBS policy and asks about equity or impact,
 * the equity-questions page is given to Ask first and kept through re-ranking, so the answer can route the person to
 * the right tool and mention the federal public input process. Read-only: this supplies text; it changes nothing.
 */

const HCBS = /\bhcbs\b|\bhome and community[- ]based\b|\bwaivers?\b|\bcadi\b|\bcdcs\b|\bmnchoices\b|\bperson[- ]centered\b|\binformed choice\b|\b245d\b|\bcommunity[- ]based services manual\b|\bcbsm\b|\bdwrs\b|\bpca\b|\bcfss\b/i;
const CHANGE = /\b(?:amend\w*|renew\w*|chang\w*|limits?|caps?|rates?|allocations?|waiting list|standards?|polic(?:y|ies)|propos\w*|draft\w*|reduc\w*|lower\w*|cuts?|rules?|notices?|letters?|forms?|exceptions?|moratorium)\b/i;
const EQUITY = /\bequity\b|\btoolkit\b|\banaly[sz]\w*|\bimpact\w*|\bburden\w*|\bdisparit\w*|\bfair\w*|\bwho (?:it|this|the change) (?:helps|affects|harms|burdens)\b|\bunintended\b/i;
const REIMAGINE = /\bwaiver reimagine\b|\bdisability waiver program\b|\b(?:individual|residential) support waiver\b|\b(?:budget|support) ranges?\b/i;
const FRONT = /\bhcbs\b|\bhome and community[- ]based services?\b/i;

/** Which HCBS pages a question calls for, most specific first. At most two. */
export function hcbsPagesFor(question: string): HcbsPageSlug[] {
  const out: HcbsPageSlug[] = [];
  if (HCBS.test(question) && CHANGE.test(question) && EQUITY.test(question)) out.push("hcbs-equity-questions");
  if (REIMAGINE.test(question)) out.push("hcbs-waiver-reimagine");
  if (out.length < 2 && FRONT.test(question)) out.push("hcbs-front-door");
  return out.slice(0, 2);
}

const lines = (items: readonly string[]) => items.map(item => `- ${plainHcbsText(item)}`).join("\n");

/** Each page's text as Ask reads it: what the page says, with the addresses it links to. */
export function hcbsPageText(slug: HcbsPageSlug): string {
  const page = HCBS_PAGES.find(p => p.slug === slug)!;
  const head = `${page.title} (${page.path})\n${page.summary}`;
  if (slug === "hcbs-front-door") {
    return [head, ...FRONT_DOOR.more,
      ...FRONT_DOOR.tasks.map(task => `## ${task.title}\n${task.intro}\n${task.links.map(link => `- ${link.label} (${link.href})${link.note ? `, ${link.note}` : ""}`).join("\n")}`),
      ...FRONT_DOOR.keepGoing.map(plainHcbsText)].join("\n\n");
  }
  if (slug === "hcbs-waiver-reimagine") {
    const w = WAIVER_REIMAGINE;
    return [head, w.intro, `## What is meant to change\n${w.changes.intro}\n${lines(w.changes.items)}\n${plainHcbsText(w.changes.after)}`,
      `## Where the work stands\n${lines(w.status.items)}\n${plainHcbsText(w.status.after)}`,
      `## Why this is an equity question\n${w.why.intro}\n${lines(w.why.items)}\n${w.why.goal}\n${w.why.reflection}`,
      `## Questions to keep in view\n${w.questions.intro}\n${w.questions.groups.map(g => `${g.title}:\n${lines(g.items)}`).join("\n")}`,
      `## What you can do now\n${lines(w.next)}`,
      `Sources: ${w.sources.map((s, i) => `[${i + 1}] ${s.title}`).join("; ")}`].join("\n\n");
  }
  const e = EQUITY_QUESTIONS;
  return [head, ...e.intro.map(plainHcbsText),
    `## Match the kind of change to a depth of analysis and a tool\nThe HCBS policy and program tools are at ${POLICY_TOOLS}.\n${e.kinds.map(k => `- ${k.change}: start with ${k.start.charAt(0).toLowerCase() + k.start.slice(1)}; also ${k.also.map(a => `${a.label} (${a.href})`).join(" and ")}`).join("\n")}\n${plainHcbsText(e.depthNote)}`,
    `## Questions for any HCBS change\n${e.every.map(g => `${g.title}:\n${lines(g.items)}`).join("\n")}`,
    `## Questions for specific kinds of change\n${e.specific.map(g => `${g.title}:\n${lines([...g.facts, ...g.items])}`).join("\n")}`,
    `## A short note to share\n${e.record.fields.map(f => `- ${f.label}`).join("\n")}\n${e.record.caution}`].join("\n\n");
}

const RESOURCE_ID = (index: number) => `00000000-d5d6-4000-8000-${String(index + 1).padStart(12, "0")}`;

/** Passages for the HCBS pages a question calls for. The equity-questions page is pinned so re-ranking keeps it. */
export function hcbsEvidence(question: string): RetrievedPassage[] {
  return hcbsPagesFor(question).map(slug => {
    const index = HCBS_PAGES.findIndex(page => page.slug === slug);
    const page = HCBS_PAGES[index];
    return { passageId: -(8201 + index), resourceId: RESOURCE_ID(index), slug, title: page.title, kind: "program_guide", tier: null, collection: "Home and community-based services", parentTitle: null,
      sourceUrl: null, heading: "Program guidance in this application · home and community-based services · confirm procedures with the Community-Based Services Manual", content: hcbsPageText(slug),
      score: 1, keywordRank: 1, semanticRank: null, ...(slug === "hcbs-equity-questions" ? { pinned: true } : {}) };
  });
}
