export type WorkPacketId =
  | "meeting-access"
  | "plain-language-notice"
  | "hard-conversation"
  | "policy-walkthrough"
  | "legislative-bill-analysis"
  | "community-listening"
  | "learning-lab-kit"
  | "intercultural-encounter";

export type WorkPacketField = {
  key: string;
  label: string;
  placeholder: string;
};

export type WorkPacketDef = {
  id: WorkPacketId;
  title: string;
  moment: string;
  guardrail: string;
  fields: WorkPacketField[];
};

export type FolioStatus = "Open" | "In progress" | "Follow-up due" | "Completed";

export type FolioEntry = {
  id: string;
  title: string;
  packetId: WorkPacketId;
  unit: string;
  savedAt: string;
  status: FolioStatus;
  reviewDate: string;
  draft: string;
  reflection: string;
};

export const FOLIO_STORAGE_KEY = "pac.workingFolio.v1";

/**
 * Each packet leads into the existing tool that does the same job, so a draft and the tool are one path,
 * not two separate places. Every address here was checked on the live One DSD site on 2026-11-30.
 */
export const PACKET_TOOLS: Record<WorkPacketId, { title: string; href: string }> = {
  "meeting-access": { title: "Prepare for a conversation", href: "/minnesota-communities/prepare" },
  "plain-language-notice": { title: "Plain-language practice", href: "/practice/plain-language" },
  "hard-conversation": { title: "The first conversation", href: "/courses/bf-02-the-first-conversation" },
  "policy-walkthrough": { title: "Equity Analysis Toolkit", href: "/equity-review/toolkit" },
  "legislative-bill-analysis": { title: "Analyze a document", href: "/equity-review/analyze" },
  "community-listening": { title: "Plan community engagement", href: "/community-outreach/plan" },
  "learning-lab-kit": { title: "Team discussion kits", href: "/learn/leadership/team-kits" },
  "intercultural-encounter": { title: "Assumption cards", href: "/minnesota-communities/assumptions" },
};

export const WORK_PACKETS: WorkPacketDef[] = [
  {
    id: "meeting-access",
    title: "Meeting and Access Prep Sheet",
    moment:
      "Planning a meeting with people with disabilities, families, interpreters, or county and community partners.",
    guardrail:
      "Build universal access in upfront rather than adding a last-minute footnote. Leave out client names and private case details.",
    fields: [
      {
        key: "meetingTitle",
        label: "Meeting topic or purpose",
        placeholder: "For example: Waiver case management partner feedback session",
      },
      {
        key: "participants",
        label: "Who is invited and what access or language needs may be present?",
        placeholder: "For example: Self-advocates, family members, ASL/CART, Somali and Hmong interpreters",
      },
      {
        key: "timing",
        label: "Lead time available",
        placeholder: "For example: 10 business days ahead",
      },
    ],
  },
  {
    id: "plain-language-notice",
    title: "Plain-Language Notice and Letter Rewrite",
    moment:
      "Drafting or revising a public letter, service notice, form instruction, or partner memo.",
    guardrail:
      "Use public or de-identified text only. Verify statutory citations and appeal wording with your program lead or Office of General Counsel before release.",
    fields: [
      {
        key: "audience",
        label: "Who will read this and what action or choice do they have?",
        placeholder: "For example: People receiving services who need to confirm a renewal step",
      },
      {
        key: "draftText",
        label: "Current paragraph or key message to simplify",
        placeholder: "Paste de-identified draft language here...",
      },
      {
        key: "languages",
        label: "Priority languages or alternative formats needed",
        placeholder: "For example: Spanish, Hmong, Somali, Karen, Oromo, Easy Read, accessible Word/HTML",
      },
    ],
  },
  {
    id: "hard-conversation",
    title: "Hard Conversation and Repair Script",
    moment:
      "Preparing for tense peer feedback, a missed handoff, a microaggression repair, or workload disagreement.",
    guardrail:
      "Supports everyday team dialogue and repair. Formal harassment, discrimination, retaliation, or ADA accommodation requests route through DHS HR, the ADA Coordinator, or Statewide Policies #1432 and #1436.",
    fields: [
      {
        key: "situation",
        label: "What happened? (observable facts only, no names)",
        placeholder: "For example: A hybrid team decision was made in the office before remote colleagues could weigh in",
      },
      {
        key: "impact",
        label: "How did it affect the work or colleague?",
        placeholder: "For example: Two team members felt excluded and had to redo part of the deliverable",
      },
      {
        key: "goal",
        label: "What working agreement or repair do you want?",
        placeholder: "For example: Share written context 24 hours before finalizing team decisions",
      },
    ],
  },
  {
    id: "policy-walkthrough",
    title: "Policy and Service Equity Walk-Through Brief",
    moment:
      "Examining a proposed rule, waiver procedure, rate or contract change, or operational redesign.",
    guardrail:
      "Voluntary preparation walk-through only—not a formally approved Equity Impact Statement. Official disposition (approve, revise, pause, pilot, reject, or escalate) remains with the program owner, unit manager, and DHS Equity Director.",
    fields: [
      {
        key: "proposal",
        label: "Policy, procedure, or service change under review",
        placeholder: "For example: Updating intake scheduling for disability waiver assessments",
      },
      {
        key: "affected",
        label: "Who carries the burden and whose perspective is currently missing?",
        placeholder: "For example: Rural families, people using AAC or interpreters, Direct Support Professionals",
      },
      {
        key: "evidence",
        label: "What verified data or lived experience do you have vs. still need?",
        placeholder: "For example: We have turnaround counts, but no feedback on why appointments are missed",
      },
    ],
  },
  {
    id: "legislative-bill-analysis",
    title: "Legislative Proposal and Bill Equity Analysis Brief",
    moment:
      "Reviewing a legislative concept, bill, amendment, or fiscal note for operational, access, and equity effects.",
    guardrail:
      "Voluntary preparation brief only—not official agency legislative testimony or legal review. Confirm statutory interpretation and formal agency position through your division lead, Government Relations, and Office of General Counsel.",
    fields: [
      {
        key: "billScope",
        label: "Bill, proposal, or provision changing (what changes and when?)",
        placeholder: "For example: Proposed waiver eligibility or county reporting change effective July 2027",
      },
      {
        key: "affectedGroups",
        label: "Affected populations, counties, providers, or interagency partners (e.g., DCYF)",
        placeholder: "For example: People with disabilities, families with LEP, rural counties, Direct Support workforce",
      },
      {
        key: "uncertainties",
        label: "Key implementation risks, fiscal/capacity gaps, or open interpretation questions",
        placeholder: "For example: County staffing capacity, data disaggregation definitions, interpreter funding",
      },
    ],
  },
  {
    id: "community-listening",
    title: "Community Listening and Report-Back Plan",
    moment:
      "Engaging community organizations, self-advocates, families, or counties while a decision is still open.",
    guardrail:
      "Always defer to the person and community in front of you. Any Tribal Nation consultation or sovereignty question routes directly to the ADSA Tribal Collective or DHS Office of Indian Policy.",
    fields: [
      {
        key: "decisionScope",
        label: "What can community input genuinely change (vs. what is fixed by law)?",
        placeholder: "For example: Input can shape outreach formats and scheduling; statutory eligibility cannot change",
      },
      {
        key: "communities",
        label: "Which communities or partner networks need to be invited early?",
        placeholder: "For example: Disability self-advocacy groups, culturally specific organizations, rural counties",
      },
      {
        key: "reportBack",
        label: "How and when will you report back what changed?",
        placeholder: "For example: Plain-language You Said / What Changed summary within 15 business days",
      },
    ],
  },
  {
    id: "learning-lab-kit",
    title: "15-Minute Team Learning Lab Kit",
    moment:
      "Facilitating a voluntary unit huddle, staff learning circle, or peer leadership discussion.",
    guardrail:
      "Strictly voluntary, non-evaluative group reflection. No attendance tracking, scores, or training credit records.",
    fields: [
      {
        key: "theme",
        label: "Everyday team habit or tension to explore",
        placeholder: "For example: Including quieter voices and hybrid colleagues in weekly project decisions",
      },
      {
        key: "scenario",
        label: "Short realistic situation for the group to discuss (de-identified)",
        placeholder: "For example: A deadline moves up and only the two loudest voices shape the new process",
      },
      {
        key: "habit",
        label: "One small two-week team experiment to try",
        placeholder: "For example: Rotate facilitator role and open 24-hour written input before locking decisions",
      },
    ],
  },
  {
    id: "intercultural-encounter",
    title: "Intercultural Encounter and Communication Prep Sheet",
    moment:
      "Preparing for a cross-cultural planning meeting, family conversation, interpreted intake, community dialogue, or supervisory check-in.",
    guardrail:
      "Cultural Humility Floor: Society-level patterns are hypotheses to check with curiosity, never labels for individuals. Keep client names and private case details out of this sheet.",
    fields: [
      {
        key: "encounter",
        label: "Upcoming meeting, conversation, or handoff (de-identified)",
        placeholder: "For example: Waiver support planning meeting with a family and qualified interpreter",
      },
      {
        key: "assumptions",
        label: "What assumptions or unwritten norms am I bringing into the room?",
        placeholder: "For example: Expecting fast yes/no answers or assuming independence means deciding alone",
      },
      {
        key: "dynamics",
        label: "What power, language, disability access, or family dynamics may matter?",
        placeholder: "For example: State authority in the room, interpretation pacing, family caregiving roles",
      },
      {
        key: "questions",
        label: "One or two plain-language questions to check meaning and stay steady if I misstep",
        placeholder: "For example: Who would you like involved in comparing these options, and what feels unclear so far?",
      },
    ],
  },
];

export function detectPersonalIdentifier(text: string): string | null {
  const s = String(text || "");
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(s)) return "Social Security number pattern detected";
  if (/\b(pmi|medicaid id|case number|client dob|date of birth)[:#\s]+\d{4,}/i.test(s)) {
    return "Client or case identifier detected";
  }
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(s)) return "Email address detected";
  return null;
}

export function mentionsTribalContext(text: string): boolean {
  return /\b(tribal|tribe|sovereignty|ojibwe|dakota|anishinaabe|red lake|mille lacs|leech lake|white earth|shakopee|prairie island|lower sioux|upper sioux|fond du lac|grand portage|bois forte|icwa|mifpa|maafpcwda|american indian)\b/i.test(
    String(text || "")
  );
}

export function buildWorkPacketDraft(
  packetId: WorkPacketId,
  unitShort: string,
  values: Record<string, string>
): string {
  const isDsd = /dsd/i.test(unitShort);
  const lensLine = isDsd
    ? "Disability Services Lens: Check Olmstead integration, Supported Decision-Making, dignity of risk, HCBS person-centered choice, and assistive-technology usability."
    : "DHS Department Lens: Check DHS Equity Policy alignment, plain-language clarity, Title VI / CLAS language access, and fair administrative burden.";

  const combined = Object.values(values).join(" ");
  const tribalBlock = mentionsTribalContext(combined)
    ? "\nMANDATORY TRIBAL SOVEREIGNTY REFERRAL:\nFor any Tribal Nation consultation, observance practice, or sovereignty question, consult the ADSA Tribal Collective (or DHS Office of Indian Policy). This resource respects Tribal sovereignty by not assuming authority to advise on Tribal-specific practices.\n"
    : "";

  if (packetId === "meeting-access") {
    return [
      `MEETING AND ACCESS PREP SHEET (${unitShort})`,
      `Topic: ${values.meetingTitle || "Upcoming team or partner meeting"}`,
      `Participants and access context: ${values.participants || "Staff, people with disabilities, families, and partners"}`,
      `Lead time available: ${values.timing || "10 business days ahead"}`,
      "",
      "1. ADVANCE MATERIALS AND FORMATS",
      "- Share the agenda, plain-language background, and open decision scope in accessible Word or HTML (never scanned PDFs).",
      "- Confirm clear heading structure for screen readers, readable contrast, and Easy Read summary where helpful.",
      "",
      "2. LANGUAGE AND COMMUNICATION ARRANGEMENTS",
      "- Confirm ASL interpreters, CART live captioning, and spoken-language interpreters (Spanish, Hmong, Somali, Karen, Oromo as needed) before locking the agenda.",
      "- Offer multiple ways to participate: live speaking, chat, advance written input, or post-meeting follow-up.",
      "",
      "3. OPENING ACCESS CHECK (FIRST 2 MINUTES)",
      "- State clearly what decision is open, how input will be used, and when participants will hear back.",
      "- Set an unhurried turn-taking pace so people using interpreters, captions, or AAC devices have full room to speak.",
      "",
      "4. PRACTICE LENS",
      `- ${lensLine}`,
      "- Cultural Humility Floor: Always defer to the person in front of you; frameworks describe patterns, not individuals.",
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "plain-language-notice") {
    const excerpt = (
      values.draftText ||
      "No draft paragraph pasted yet—paste de-identified wording above to tailor your rewrite."
    ).slice(0, 420);
    return [
      `PLAIN-LANGUAGE NOTICE AND LETTER REWRITE (${unitShort})`,
      `Intended reader and action: ${values.audience || "Service recipient, family member, or partner"}`,
      `Languages and formats planned: ${values.languages || "Plain-language English plus priority translation check"}`,
      "",
      "1. 15-SECOND READER CHECK",
      "- Lead with what is changing and what it means for the reader in active voice ('You can...' / 'We will...').",
      "- Put exact choices, deadlines, and contact steps in a short bulleted list near the top.",
      "- State clearly how to request a free interpreter, translated copy, large print, or accessible format—the burden never rests on the person.",
      "",
      "2. WORKING DRAFT STRUCTURE",
      `Excerpt reviewed: "${excerpt}"`,
      "- Opening sentence: State the purpose and reader impact in plain everyday words.",
      "- Your choices: List 2 to 3 concrete options without agency acronyms.",
      "- Need help in your language or format? Include a direct, accessible contact line.",
      "",
      "3. VERIFICATION GUARDRAIL",
      "- Preparation draft only. Confirm statutory terms, appeal rights, and official wording with your program lead or Office of General Counsel before release.",
      `- ${lensLine}`,
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "hard-conversation") {
    return [
      `HARD CONVERSATION AND REPAIR SCRIPT (${unitShort})`,
      `Observable situation: ${values.situation || "A workplace communication breakdown or exclusion"}`,
      `Observed impact: ${values.impact || "Affected colleagues had less room to contribute or clarify expectations"}`,
      `Desired working agreement: ${values.goal || "A clear, fair routine moving forward"}`,
      "",
      "1. OPENING (OBSERVATION WITHOUT ASSUMING MOTIVE)",
      `"I want to check in about ${values.situation || "our recent handoff"}. I noticed ${values.impact || "some voices were left out before the choice settled"}, and I want to hear how it landed from your perspective before we decide what to adjust."`,
      "",
      "2. TWO LISTENING QUESTIONS",
      '- "What was your experience of how that played out, and what did you need in that moment?"',
      '- "What is one concrete change in how we share information or make decisions that would work better next time?"',
      "",
      "3. FOLLOW-THROUGH AGREEMENT",
      `- Proposed team habit: ${values.goal || "Share written context 24 hours before locking decisions and rotate who speaks first."}`,
      "- Check-in: Revisit in two weeks to ask whether the adjustment actually helped.",
      "",
      "4. AUTHORITY AND SAFETY BOUNDARY",
      "- Everyday team dialogue stays in coaching and repair. Formal harassment, discrimination, retaliation, or ADA accommodation matters route directly to DHS HR, the ADA Coordinator, or Statewide Policies #1432 and #1436.",
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "policy-walkthrough") {
    return [
      `POLICY AND SERVICE EQUITY WALK-THROUGH BRIEF (${unitShort})`,
      `Proposal under review: ${values.proposal || "Proposed policy, workflow, or service adjustment"}`,
      `Affected groups and missing voices: ${values.affected || "People with disabilities, families, interpreters, rural partners"}`,
      `Current evidence vs. open questions: ${values.evidence || "Administrative counts available; lived-experience feedback still needed"}`,
      "",
      "1. VERIFIED EVIDENCE (WHAT IS CURRENTLY ESTABLISHED)",
      `- Scope of change: ${values.proposal || "Name the exact rule or workflow step changing."}`,
      `- Verified evidence on hand: ${values.evidence || "List verified data and citations (distinguish facts from hypotheses)."}`,
      "",
      "2. CAUSAL OPERATING CHECK (WHERE SYSTEMS PRODUCE UNEQUAL BURDEN)",
      `- ${lensLine}`,
      "- Check the full chain: policy definition, data disaggregation, client workflow effort, high-discretion decision points, provider/language capacity, incentives, and feedback loops.",
      "- Interagency boundary check: If child, youth, or family data or services intersect, confirm DHS-DCYF ownership and handoff responsibilities.",
      "",
      "3. GAPS TO RESOLVE BEFORE FINALIZING",
      `- Perspectives still missing: ${values.affected || "Identify who has not yet been heard."}`,
      "- Next step: Invite affected people or lead-agency partners while options remain genuinely open.",
      "",
      "4. CALIBRATED OPTIONS AND RECOMMENDED DISPOSITION",
      "- Option A (Immediate barrier reduction): Improve notice clarity, timing, and access supports within existing authority.",
      "- Option B (Structural redesign): Work with unit leadership and Equity Champion to revise the underlying workflow, data field, or contract expectation.",
      "- Proposed disposition to confirm with owner: Approve / Revise / Pause / Pilot with safeguards / Escalate.",
      "",
      "5. AUTHORITY NOTE",
      "- Voluntary preparation walk-through only—not a formally approved Equity Impact Statement. Formal decision authority remains with the program owner, manager, and DHS Equity Director.",
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "legislative-bill-analysis") {
    return [
      `LEGISLATIVE PROPOSAL AND BILL EQUITY ANALYSIS BRIEF (${unitShort})`,
      `Proposal or bill under review: ${values.billScope || "Proposed statutory, budget, or rule change"}`,
      `Affected populations and systems: ${values.affectedGroups || "People with disabilities, families, counties, Tribal Nations, providers, and interagency partners"}`,
      `Key uncertainties and capacity gaps: ${values.uncertainties || "Fiscal/staffing capacity, data definitions, and effective-date readiness"}`,
      "",
      "1. PLAIN-LANGUAGE PROVISION MAP",
      `- What changes: ${values.billScope || "Summarize what the proposal adds, modifies, or removes in plain language."}`,
      "- Who holds decision or rulemaking authority, what dates govern phase-in, and where DHS/DCYF or county responsibilities intersect.",
      "",
      "2. AFFECTED POPULATIONS AND ADMINISTRATIVE BURDEN",
      `- Affected groups: ${values.affectedGroups || "Identify disability, race/ethnicity, language, geographic, and workforce impacts."}`,
      `- ${lensLine}`,
      "- Check learning, compliance, and psychological burden across the full client and provider journey.",
      "",
      "3. DOCUMENTED EFFECTS VS. PLAUSIBLE HYPOTHESES",
      "- Documented facts: Cite only verified statutory language, fiscal notes, and established agency data.",
      `- Open questions to verify: ${values.uncertainties || "Name the missing data or community/county input needed before taking a formal position."}`,
      "",
      "4. STAKEHOLDER PERSPECTIVES AND IMPLEMENTATION RISKS",
      "- Map strongest good-faith arguments from supporters, critics, implementers, and affected communities.",
      "- Identify communications, interpreter/accessibility funding, IT/data, and frontline workload dependencies.",
      "",
      "5. AUTHORITY AND MONITORING GUARDRAIL",
      "- Preparation brief only—not official agency legislative testimony or legal interpretation. Confirm formal agency position with division leadership, Government Relations, and Office of General Counsel.",
      "- Track amendments and fiscal-note revisions to reassess material changes.",
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "community-listening") {
    return [
      `COMMUNITY LISTENING AND REPORT-BACK PLAN (${unitShort})`,
      `Scope of influence: ${values.decisionScope || "Clarify what community input can shape vs. what is fixed by law"}`,
      `Communities and partners to invite early: ${values.communities || "Self-advocates, families, culturally specific organizations, counties"}`,
      `Report-back commitment: ${values.reportBack || "Plain-language summary within 15 business days"}`,
      "",
      "1. PURPOSE AND PARTICIPATION LEVEL",
      "- State plainly whether the session is informing, listening, consulting, or co-designing—and what choices remain genuinely open so participation is never performative.",
      "- Confirm applicable compensation, accessibility, and staff capacity arrangements before inviting participation.",
      "",
      "2. ACCESSIBLE PARTICIPATION OPTIONS",
      "- Offer multiple channels (accessible virtual session with CART and interpreters, phone option, plain-language written input) with realistic lead time.",
      "- Cultural Humility Floor: Every community knows itself better than any written brief. Always defer to the people in the room.",
      "",
      "3. AUDITABLE 'YOU SAID / WHAT CHANGED' REPORT-BACK",
      "- What we heard (key themes in plain language)",
      "- What changed because of your input (with named owners and timelines)",
      "- What could not change and why",
      `- When participants will hear back: ${values.reportBack || "Set an explicit date"}`,
      "",
      "4. SOVEREIGNTY AND AUTHORITY GUARDRAIL",
      "- Any Tribal Nation consultation or sovereignty question routes directly to the ADSA Tribal Collective or DHS Office of Indian Policy.",
      tribalBlock,
    ].join("\n").trim();
  }

  if (packetId === "intercultural-encounter") {
    return [
      `INTERCULTURAL ENCOUNTER AND COMMUNICATION PREP SHEET (${unitShort})`,
      `Encounter context: ${values.encounter || "Upcoming planning meeting, service conversation, or team check-in"}`,
      "",
      "CULTURAL HUMILITY FLOOR",
      "- Society-level cultural patterns (around hierarchy, family decision-making, directness, or rules) are hypotheses to check with curiosity—never labels for the person in front of you.",
      "- Defer to the lived experience, preferred language, and self-determination of the person you are meeting with.",
      "",
      "1. CHECKING MY OWN ASSUMPTIONS BEFORE WALKING IN",
      `- Assumptions or unwritten habits I am watching for: ${values.assumptions || "Rushing for a fast yes/no, treating silence as agreement, or equating independence with deciding alone"}`,
      "- Pause check: What am I observing directly, versus what story am I attaching to it?",
      "",
      "2. POWER, ACCESS, AND COMMUNICATION DYNAMICS",
      `- Dynamics in the room: ${values.dynamics || "State/agency authority, qualified interpreter pacing, disability access, or family support roles"}`,
      `- ${lensLine}`,
      "- Pace check: Build in breathing room for interpretation, questions, and time to consult trusted supporters before treating anything as final.",
      "",
      "3. CLARIFYING QUESTIONS & DIGNIFIED REPAIR",
      `- Plain-language questions to open the floor: ${values.questions || '"What matters most to you in how we talk through this today, and who would you like involved?"'}`,
      '- If someone says "that sounds fine": Check the actual next step gently—"Would you like to compare one more option, or take a few days to think it over?"',
      '- If I make a misstep: Keep repair brief and steady—"Thank you for flagging that. I jumped ahead—let me back up and hear how you see it."',
      "",
      "4. BOUNDARIES AND THE PERSON OR AREA RESPONSIBLE",
      "- Keep client names, PMI numbers, and private case details out of voluntary working notes.",
      "- Where work crosses agency lines, keep DHS, DCYF, and DCT responsibilities distinct.",
      tribalBlock,
    ].join("\n").trim();
  }

  return [
    `15-MINUTE TEAM LEARNING LAB KIT (${unitShort})`,
    `Theme: ${values.theme || "Everyday inclusive team habits"}`,
    `Scenario: ${values.scenario || "A fast-moving deadline narrows who shapes a team decision"}`,
    `Two-week experiment: ${values.habit || "Test one concrete meeting or handoff adjustment for two weeks"}`,
    "",
    "1. GROUNDING (2 MINUTES)",
    "- Reminder: Participation is voluntary and non-evaluative—no scores, no credit tracking, and no client or personnel names.",
    "",
    "2. SCENARIO DISCUSSION (8 MINUTES)",
    `- Situation: ${values.scenario || "Read the de-identified scenario aloud."}`,
    '- Prompt 1: "Whose perspective or access need is easiest to overlook when timelines tighten?"',
    '- Prompt 2: "What happens to the people we serve if we keep our current routine untouched?"',
    '- Prompt 3: "Who usually speaks first in our meetings, and how can we widen who shapes the outcome?"',
    "",
    "3. ONE TWO-WEEK EXPERIMENT (5 MINUTES)",
    `- Habit to test: ${values.habit || "Agree on one observable team habit for the next two weeks."}`,
    "- Check-in: Spend 3 minutes at the next team meeting asking what worked, what barrier showed up, and what to adjust.",
    tribalBlock,
  ].join("\n").trim();
}

export function downloadDraftFile(
  title: string,
  bodyText: string,
  unitShort: string,
  format: "doc" | "txt"
) {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "working-draft";
  const escaped = bodyText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const blob =
    format === "doc"
      ? new Blob(
          [
            `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#142230;margin:36pt;}h1{color:#003865;font-size:17pt;border-bottom:2pt solid #78BE21;padding-bottom:6pt;}pre{white-space:pre-wrap;font-family:Calibri,Arial,sans-serif;}</style></head><body><h1>${title}</h1><p><em>${unitShort} People, Access and Culture — Voluntary Preparation Draft (Property of Gary Banks)</em></p><pre>${escaped}</pre></body></html>`,
          ],
          { type: "application/msword;charset=utf-8" }
        )
      : new Blob([`${title}\n${unitShort} People, Access and Culture\n\n${bodyText}`], {
          type: "text/plain;charset=utf-8",
        });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function readFolioEntries(): FolioEntry[] {
  try {
    const raw = window.localStorage.getItem(FOLIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item): FolioEntry => ({
      ...item,
      status: item.status ?? "Open",
      reviewDate: item.reviewDate ?? "",
      reflection: item.reflection ?? "",
    }));
  } catch {
    return [];
  }
}

export function saveFolioEntry(
  entry: Omit<FolioEntry, "id" | "savedAt" | "reflection" | "status" | "reviewDate">
): FolioEntry[] {
  const current = readFolioEntries();
  const next: FolioEntry[] = [
    {
      ...entry,
      id: `folio-${Date.now()}`,
      savedAt: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      status: "Open" as FolioStatus,
      reviewDate: "",
      reflection: "",
    },
    ...current,
  ].slice(0, 30);
  try {
    window.localStorage.setItem(FOLIO_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Browser storage is optional
  }
  return next;
}
