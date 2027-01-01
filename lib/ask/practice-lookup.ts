import type { AskResult } from "./ask";
import type { Citation } from "./compose";
import { serviceSteps, serviceUrl } from "../program/mnchoices";
import staffLinks from "../../data/search/staff-links.json" with { type: "json" };

function reply(answer: string, citations: Citation[], followUps: string[]): AskResult {
  return { answer, citations, related: [], followUps, retrieved: citations.length, timings: { program_source: 1 }, outcome: "answered" };
}

// Keep other tasks, complex cases, rights questions and data comparisons in normal retrieval.
function serviceStart(q: string) {
  const question = /\b(?:what|how|who) (?:should|can|do|does|would) (?:i|we|staff|(?:the |a |my )?(?:case manager|service coordinator)) (?:check|verify|do|follow up|respond|contact|call|review)\b/;
  const next = /\b(?:what next|what (?:are|is) (?:the |my )?next steps?|what (?:do|should) i do next|what steps should)\b/;
  const waiting = /\b(?:(?:never|not|hasnt|havent|didnt|has yet to|still waiting to) (?:yet )?(?:start|started|begin|begun|arrived|arrive)|no one (?:has )?(?:come|arrived|showed up)|still waiting for (?:the )?(?:first|service|a worker))\b/;
  if (!/\b(?:hcbs|home and community based services?)\b/.test(q) || !/\b(?:approved|authori[sz]ed)\b/.test(q)) return false;
  if (!waiting.test(q) || !(question.test(q) || next.test(q))) return false;
  if (/\b(?:not (?:yet )?|never |hasnt been |wasnt |werent |isnt )(?:approved|authori[sz]ed)\b/.test(q)) return false;
  return !/\b(?:denied|pending|appeal\w*|legal|law|statute|eligib\w*|polic\w*|deadline\w*|notice|terminat\w*|complaint|grievance|report\w*|county|counties|dashboard|data|statistics|percent\w*|compare|survey|research|chart|contract\w*|billing|payment|fraud|emergency|abuse|neglect|danger|translation|interpreter|training|draft|write|summarize|explain|why)\b/.test(q);
}

function checkStart(): AskResult | undefined {
  const provider = serviceSteps.find(s => s.id === "provider");
  const delivery = serviceSteps.find(s => s.id === "delivery");
  if (!provider || !delivery) return;
  const citations = [delivery, provider].map((step, i) => ({
    n: i + 1, passageId: null, slug: "agency-mnchoices-" + step.id, title: "MnCHOICES · " + step.name,
    parentTitle: null, excerpt: [step.inspect, step.lead + " — " + step.action, step.measure].join(" "), sourceUrl: step.source,
  }));
  return reply([
    "Start with the person. Ask what support they need today and whether it is safe to wait. Follow the appropriate safety process for immediate concerns. [1]",
    "1. Check the [authorization and provider](" + serviceUrl("provider") + "). Did the provider accept the referral? Confirm the agreed start date and ask whether the provider has staff available for the hours and location the person needs. [2]",
    "2. Check [what the person received](" + serviceUrl("delivery") + "). Compare the agreed start with the actual first visit and the planned hours with the hours delivered. Ask about a requested delay, a missed shift or a billing delay. If the agreed date passed without a visit, record that the person is still waiting. [1]",
    "3. Agree on a backup plan with the person and provider. Name who will follow up and when. Check back with the person to confirm the first visit happened and the ongoing schedule works for them. [1][2]",
  ].join("\n\n"), citations, ["What can we do if the provider has no staff for the agreed hours?", "How should we track missed shifts after the first visit?"]);
}

const links: Record<string, string> = staffLinks;
const support = [
  {
    intent: /\b(?:interpreters?|interpreting|interpretation|translations?|translated|translating|translate|translators?|language (?:help|access|assistance))\b/,
    href: "/access-and-support#language", title: "Language access",
    text: "Ask the program providing the service for a qualified interpreter for a conversation or a translation for written information. Check which language the person prefers for each.",
    excerpt: "Ask the program or worker handling the service for a qualified interpreter, help understanding a letter, or a translated document. Tell them the language you prefer for speaking and for reading.",
  },
  {
    intent: /\b(?:accessible (?:documents?|forms?|files?|pdfs?)|(?:document|digital|pdf) accessibility|office of accessibility|screen reader\w*)\b/,
    href: "/access-and-support#digital", title: "Office of Accessibility",
    text: "Use this link for help making documents and digital services accessible. If someone needs a usable copy now, ask the issuing program for an alternative while the owner fixes the original.",
    excerpt: "Use Minnesota IT Services for digital accessibility standards, training and help finding an agency digital accessibility coordinator. When a document fails, give the reader a usable alternative through the issuing program while the owner fixes the original.",
  },
].map(item => ({ ...item, slug: Object.keys(links).find(key => links[key] === item.href) }));

/** Answer only concrete staff checks or navigation on the Communities directory. */
export function practiceLookup(query: string, screenPath?: string): AskResult | undefined {
  const q = query.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  if (!q || q.length > 260) return;
  if (serviceStart(q)) return checkStart();
  if (!/^\/(?:community-briefs|minnesota-communities|essentials\/communities)\/?$/.test(screenPath ?? "")) return;
  if (!/\b(?:(?:which|what) (?:links?|options?|buttons?|sections?)|where (?:do|should|can|would|is|are)|how (?:do|can) i (?:find|open|get to)|link to|where to (?:find|go|click))\b/.test(q)) return;
  if (/\b(?:why|policy|law|legal|complaint|appeal|cost|pay|hire|course|training|conflict|accommodation|email|phone|history|statistics|standard\w*|sign language|asl)\b/.test(q)) return;
  const matches = support.filter(s => s.intent.test(q));
  const citations: Citation[] = [], lines: string[] = [];
  for (const item of matches) {
    if (!item.slug) return;
    const n = citations.length + 1;
    citations.push({ n, passageId: null, slug: item.slug, title: item.title, parentTitle: null, excerpt: item.excerpt, sourceUrl: item.href });
    lines.push("[" + item.title + "](" + item.href + ") — " + item.text + " [" + n + "]");
  }
  if (!lines.length) return;
  if (lines.length === 2) lines.push("A person may need both. Ask separately about language and format, then check that they can use the document. [1][2]");
  return reply(lines.join("\n\n"), citations, ["How can I check that the person can use the notice?", "What should I ask before the meeting?"]);
}
