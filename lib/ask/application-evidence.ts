import type { RetrievedPassage } from "./retrieve";

/**
 * The application's own facts, as evidence for Ask (owner, December 21, 2026).
 *
 * Asked "Is using this application required?", "Will my supervisor see what I read?" or "Where are my journal notes
 * saved?", Ask had no source about the application itself: it said its sources did not establish a requirement and
 * sent the person to ask a supervisor, or described other journal apps from a web search (measured 2026-12-21). When a
 * question is about this application, this passage is given to Ask first and kept through re-ranking, and the web is
 * not searched, since outside pages describe other products.
 *
 * Every statement here is true of the application as built; check the code named beside each one before changing it:
 * - voluntary and invitational: AGENTS.md ("Strictly voluntary"), app/about/page.tsx;
 * - no staff sign-in or account; nothing reported to supervisors: components/personal-settings.tsx, app/about/page.tsx;
 * - the journal is encrypted and kept only in this browser; a shared device keeps none: lib/private-notebook.ts,
 *   components/personal-settings.tsx;
 * - practice notes, drafts, lesson answers and a course place stay in this browser: components/use-workspace-storage.ts,
 *   lib/rise/progress.ts;
 * - practice scenario choices are not scored or kept: components/branching-simulation.tsx,
 *   lib/workplace-practice/practices.ts, lib/community-practice/practices.ts;
 * - monthly page totals, never people, never under ten, personal pages not counted: AGENTS.md ("Page visit totals"),
 *   app/api/visits/route.ts, lib/quality/tallies.ts;
 * - "Help improve this page" feedback is a count by category with no names: app/api/quality/feedback/route.ts;
 * - Ask sends the question (and the page, if asked from one) to an outside AI service and may run a public web
 *   search; nothing about the question or answer is stored: lib/ask/openai.ts, lib/ask/web-search.ts, lib/ask/log-safe.ts;
 * - Inside DSD ideas are stored as the idea text alone and read by the program owner: app/api/inside-dsd/ideas/route.ts,
 *   app/manage/inside-dsd/page.tsx.
 * Read-only: this supplies text; it changes nothing.
 */

export const APPLICATION_SLUG = "site-about-this-application";
/** The public page that explains, before anyone takes part, what is voluntary and what stays private. */
export const APPLICATION_ADDRESS = "/about#participation-title";
export const APPLICATION_TITLE = "About this application: voluntary, and private by design";

/** The question points at this application, the person's own use of it, or their journal in it. */
const ABOUT_THIS = [
  /\bthis (?:application|app|site|website|web ?site|program|programme)\b|\bthe (?:application|app|site|website)\b/i,
  /\bpeople,? access(?:,)? and culture\b/i,
  /\bwhat (?:i|we) (?:read|ask|type|write|look at|open|do|use)\b(?:[^.?!]{0,40})\bhere\b/i,
  /\b(?:read|reading|ask|asking|use|using|type|typing|write|writing|visit|visiting)\b[^.?!]{0,20}\bhere\b/i,
  /\b(?:supervisors?|managers?|boss|leaders?|anyone|someone)\b[^.?!]{0,30}\b(?:see|know|find out|track|view|tell)\b[^.?!]{0,20}\bwhat i (?:read|ask|open|look at|search|type|write)\b/i,
  /\b(?:my|the) journal\b|\bjournal (?:notes?|entries|entry)\b|\bmy (?:practice )?notes\b|\bmy reflections\b/i,
  /\b(?:sign|log)[- ]?(?:in|on)\b|\b(?:need|have|create|make|open|set up) (?:an |my )?account\b/i,
];

/** What the person wants to know about it: whether it is required or tracked, who can see what, where things are kept. */
const ABOUT_WHAT = /\b(?:required|requirement|require|mandatory|compulsory|voluntary|optional|assigned|have to (?:use|do|complete)|must (?:i |we )?(?:use|do|complete)|track\w*|monitor\w*|record(?:s|ed|ing)?|logs?|logged|privacy|private|confidential|anonymous\w*|supervisors?|managers?|boss|lead(?:er)?s? see|who (?:can )?sees?|see what|sees? (?:my|what)|performance (?:review|evaluation|appraisal)|counts? (?:toward|towards|in|for)|saved?|stor(?:e|ed|age)|kept|keep|sign[- ]?in|log[- ]?in|account|password|encrypt\w*|data)\b/i;

/** True when a question is about this application itself: whether it is required, tracked or private, and where notes are kept. */
export function asksAboutApplication(question: string): boolean {
  return ABOUT_THIS.some(pattern => pattern.test(question)) && ABOUT_WHAT.test(question);
}

/** The passage, in the application's own voice: inviting, honest and exact. */
export function applicationFacts(unitName: string): string {
  return [
    `${unitName} is voluntary. It is an invitation for staff who are curious, or who want a better way to do their work with an equity-centered mindset. Using it is never assigned, tracked or assessed, and nothing in it is turned into a score, a record or a supervisor report, so there is nothing from it that could count in a performance review. Come when it helps, and take what is useful.`,
    "There is no staff sign-in and no account. Nothing in the application tracks who someone is or what any one person reads, opens or asks, and nothing is reported to supervisors or managers.",
    "Your journal is encrypted and kept only in your own browser on this device. It needs no sign-in or passphrase. It does not follow you to another device, and clearing the browser removes it, so download a copy whenever you want to keep one. A device set up as shared keeps no journal.",
    "Practice notes and drafts stay in your browser too. Some tools keep your draft, lesson answers or your place in a course in this browser so you can come back to them. None of it is sent anywhere unless you choose to send a draft to Ask for feedback.",
    "The choices you make in practice scenarios are not scored or kept: the path you take lives only on the open page and is gone when it closes.",
    "To learn which resources are useful, the application counts how often each page is opened, as monthly totals for the page and never for a person: no names, accounts, network addresses, devices or search words, and no count under ten is ever shown. Personal pages, such as the journal and your privacy settings, are not counted.",
    "Feedback sent with \"Help improve this page\" is counted by category, with no names.",
    "When you use Ask, your question (and the page you are on, if you ask from a page) is sent to an outside AI service so it can write the answer, and Ask may run a public web search for current facts. The application does not save the question or the answer.",
    "Ideas shared through the Inside DSD idea form are stored without names, and the program owner reads them.",
    "Where something in the application is part of a required department process, it says so plainly and points to the official record. Learning and practice here stay voluntary.",
  ].join("\n\n");
}

/** Told to the writer when the question is about the application, so the answer is direct and warm rather than hedged. */
export const APPLICATION_GUIDANCE = "\nThis question is about this application itself. Answer it directly from the passage titled \"About this application\": say plainly what is true (for example, that using the application is voluntary, or that the journal stays encrypted in the person's own browser), in a warm, inviting tone, and cite it. Do not say the sources do not establish the answer, do not describe other products or apps, and do not send the person to ask a supervisor whether the application is required. Do not claim more privacy than the passage states.";

/** The passage Ask reads for a question about the application. Nothing is read from the database. */
export function applicationPassage(unit: { name: string }): RetrievedPassage {
  return {
    passageId: -7201, resourceId: "00000000-ca00-4000-8000-000000000002", slug: APPLICATION_SLUG, title: APPLICATION_TITLE, kind: "guide", tier: null,
    collection: null, parentTitle: null, sourceUrl: null, heading: "How this application works: what is voluntary, and what stays private",
    content: applicationFacts(unit.name), score: 1, keywordRank: 1, semanticRank: null, pinned: true,
  };
}

/** Where Ask's link to the passage opens: the application's own page about taking part. */
export function applicationHref(slug: string): string | undefined {
  return slug === APPLICATION_SLUG ? APPLICATION_ADDRESS : undefined;
}
