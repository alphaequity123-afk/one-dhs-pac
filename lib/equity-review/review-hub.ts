/**
 * The equity review hub (/equity-review on One DSD). Moved from the original One DSD application at step 11 of
 * docs/ONE-CODEBASE-PLAN.md (app/equity-review/page.tsx, lib/program/review-resources.ts and
 * components/equity-analysis-ladder.tsx there), wording unchanged except where noted. One DHS opens the Equity
 * Analysis Toolkit at this address instead (lib/unit-redirects.ts).
 */

/** The two review tools are self-contained pages; their former addresses forward to them (lib/equity-review/redirects.ts). */
export const REVIEW_TOOL_FILES = {
  general: "/library/equity-review-tools/DSD_Equity_Policy_Analysis_Tool.html",
  hcbs: "/library/equity-review-tools/DSD_HCBS_Equity_Policy_Analysis_Tool.html",
} as const;

export const REVIEWS = [
  { title: "Policy, process, and service equity review", summary: "Examine who is affected, compare alternatives, and record responsibilities and follow-through.", href: "/equity-review/general" },
  { title: "Home and community-based services equity review", summary: "Explore service access, state choices, provider capacity, and the experiences of people using home and community-based services.", href: "/equity-review/hcbs" },
  { title: "Structural equity analysis", summary: "Trace barriers through a process, examine decision rights and evidence, and plan a change with a responsible role and a review date.", href: "/equity-review/structural" },
] as const;

/**
 * "DHS Equity Analysis Toolkit" opens the toolkit directly (its former /equity-review/toolkit address forwards there).
 * "Analyze a document" stays switched off (owner decision, plan question 4): Ask reads an attached document instead,
 * and its address says so (app/equity-review/analyze/page.tsx).
 */
export const REVIEW_TOOLS = [
  { id: "toolkit", title: "DHS Equity Analysis Toolkit", summary: "Work through a decision with your evidence and the people it affects.", href: "/learn/equity-toolkit#analysis-1" },
  { id: "analyze-document", title: "Ask about a document", summary: "Attach a policy, plan or notice in Ask and ask what it means for the people affected.", href: "/ask" },
  { id: "working-group-plan", title: "Plan a legislatively required working group", summary: "Turn a statutory charge into a work plan.", href: "/equity-review/working-group-plan" },
] as const;

/** One way to analyze a decision, scaled by depth. */
export const DEPTH_LADDER = {
  kicker: "Analyze a decision",
  title: "Analyze a decision at the right depth",
  intro: "Equity analysis scales with the stakes. Most decisions need a short, honest check; a few need sustained attention from several people. Each level below points to the next, so you can start small and go deeper only when the work calls for it. When DHS policy requires a full equity analysis, a quick check does not satisfy it: see",
  policyLink: { label: "the DHS equity analysis policy", href: "/equity-policy" },
  rungs: [
    {
      level: "Quick check", time: "About ten minutes", href: "/practice/gp-12", label: "Start an Equity Pause",
      who: "Best for routine decisions: a schedule, a template, a small change to a process.",
      next: "If the check surfaces a real barrier, or a group that would experience the decision differently, move up to a standard analysis.",
    },
    {
      level: "Standard analysis", time: "An hour or more", href: "/practice/gp-7", label: "Work through an equity analysis",
      who: "Best for decisions that change how people reach services, information, or opportunities.",
      next: "Use a planning sheet before your team reviews a decision. If the barrier turns out to be built into a process or a system, an in-depth review is the right next step.",
      extra: { href: "/learn/equity-toolkit/resources", label: "Explore examples and planning sheets" },
    },
    {
      level: "In-depth review", time: "Several sessions", href: "/equity-review", label: "Choose an in-depth review",
      who: "Best for policies, HCBS service changes, and barriers that run through an entire process.",
      next: "Involve the people affected and the person or area responsible before the decision is final.",
    },
  ],
} as const;

/** The narrated explainer the original showed with the ladder. The recording is served at the same addresses. */
export const DEPTH_VIDEO = {
  title: "Analyzing a decision at the right depth",
  summary: "Learn to match an equity analysis to the stakes of a decision, from a ten-minute quick check to an in-depth review, and recognize when a quick check is not enough.",
  runtime: "4 minutes, 27 seconds",
  src: "/videos/explainers/decision-depth/video-1080p.mp4",
  poster: "/videos/explainers/decision-depth/poster.jpg",
  captions: "/videos/explainers/decision-depth/captions.vtt",
  transcript: "/videos/explainers/decision-depth/transcript.txt",
} as const;

export const REVIEW_PREPARATION = [
  "Start with the decision, what can change, and who is affected. Record what people have shared, what remains uncertain, and how alternatives would distribute benefits and burdens. A completed form is a starting point for sound judgment, not proof that a decision is equitable.",
  "When inviting community perspectives, ask about experience, barriers, priorities, and possible improvements. Staff remain responsible for connecting those contributions with policy and service evidence.",
  // The original's note on each tool's storage and on document analysis was about tools that are no longer offered here.
  "Keep names, case details, personnel information and other confidential material out of these learning tools. Review any exported copy before sharing it.",
] as const;

export const REVIEW_GUIDANCE = {
  paragraphs: [
    "Staff anywhere in DHS can use the reviews independently. The Equity and Inclusion Operations Consultant offers guidance and feedback.",
    "The consultant workspace brings supplied evidence, affected perspectives, alternatives, and practical actions together. Explore a practice situation, examine gaps, and connect the work to ADSA equity goals when relevant.",
  ],
  links: [
    { label: "Research and policy analysis", note: "Consultant sign-in required", href: "/consultant/analysis" },
    { label: "DHS equity policy", href: "/equity-policy" },
    // The original linked its One DSD planning page, which now opens Begin with equity (proxy.ts, plan step 5).
    { label: "Begin with equity", href: "/start" },
    { label: "Support and guidance", href: "/support/right-person" },
  ],
} as const;
