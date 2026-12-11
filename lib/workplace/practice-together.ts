/**
 * One DSD "Practice together" workgroup resources grounded in Bernstein & Salipante (2025),
 * Sustainable Inclusion through Performance-Driven Practices (Cambridge University Press),
 * and independent empirical studies.
 *
 * Strictly voluntary, organization-neutral, zero-PII, and designed exclusively for
 * printable / downloadable team sheets (Word and PDF) with zero user or browser tracking.
 */

export type PracticeSheetSection = {
  heading: string;
  paragraphs?: string[];
  ordered?: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
};

export type PracticeSheet = {
  slug: string;
  number: number;
  title: string;
  shortTitle: string;
  category: "Interaction" | "Onboarding" | "Accountability" | "Systems" | "Framing";
  summary: string;
  purpose: string;
  audience: string;
  time: string;
  sections: PracticeSheetSection[];
  relatedLinks: Array<{ title: string; href: string }>;
};

export const PRACTICE_TOGETHER_SHEETS: PracticeSheet[] = [
  {
    slug: "six-practices-conversation",
    number: 1,
    title: "Six practices team conversation",
    shortTitle: "Six practices conversation",
    category: "Interaction",
    summary: "Help a team see which inclusive interaction practices are already part of how it works and choose one to strengthen.",
    purpose: "Help a team see which inclusive interaction practices are already part of how it works, and choose one to strengthen.",
    audience: "Any team or workgroup. Anyone on the team can lead it.",
    time: "About 30 minutes (or split across two meetings).",
    sections: [
      {
        heading: "How to use this sheet",
        ordered: [
          "Read the purpose aloud: \"This is a conversation about how we work together. It is not a rating of the team or of anyone on it.\"",
          "Go through the table one row at a time. For each practice, ask the question and let everyone answer once before anyone answers twice. People may pass or answer in writing.",
          "Choose one practice to try. Pick the one the team has the most energy for.",
          "Name who will remind the team, and agree when the team will look at it again.",
        ],
      },
      {
        heading: "The six practices",
        table: {
          headers: ["Practice", "What it looks like when it is working", "A question to ask together", "One small practice to try"],
          rows: [
            ["Shared purpose", "People can say what the team is for and who it serves.", "When did we last say out loud what this work is for?", "Open each meeting with one sentence about the purpose and who it serves."],
            ["Mixing", "People work with different colleagues, often.", "Who on this team have I not worked with directly?", "Change pairs or small groups each time the team meets."],
            ["Needing each other", "Tasks draw on more than one person’s knowledge.", "Where do we work side by side but not together?", "Pair two people with different knowledge on one real task."],
            ["Working through conflict", "Disagreement about the work is heard and used.", "What do we do now when we disagree?", "Write three team rules for disagreement and read them before hard topics."],
            ["Comfort and confidence", "People ask questions and try things without fear of looking foolish.", "What makes it easier to speak up here? What makes it harder?", "Begin with a short check-in that everyone answers."],
            ["Equal standing", "Everyone has information, a voice, and a turn at visible roles.", "Who usually guides, takes notes, or presents? Who has not yet?", "Rotate meeting roles on a simple list."],
          ],
        },
      },
      {
        heading: "A good ending (printable team note)",
        paragraphs: [
          "Before closing, write down on your printed sheet: (1) the one practice your team chose, (2) who will bring it back up at the next meeting, and (3) the date you agreed to check how it is working.",
        ],
      },
    ],
    relatedLinks: [
      { title: "A meeting frame for inclusive interaction", href: "/one-dsd/workplace/practice-together/inclusive-meeting-frame" },
      { title: "Team discussion kits (repeating series)", href: "/learn/leadership/team-kits" },
      { title: "Research companion: How working together builds inclusion", href: "/research-and-evidence/inclusive-interactions" },
    ],
  },
  {
    slug: "inclusive-meeting-frame",
    number: 2,
    title: "A meeting frame for inclusive interaction",
    shortTitle: "Inclusive meeting frame",
    category: "Interaction",
    summary: "One simple seven-step structure a team can use every time it meets so inclusive interaction becomes routine.",
    purpose: "Give a team one simple structure to use every time it meets, so inclusive interaction becomes routine.",
    audience: "Anyone who leads, guides, or rotates facilitation for a team meeting.",
    time: "Fits inside any standing 30- to 60-minute team meeting.",
    sections: [
      {
        heading: "The seven-step meeting frame",
        ordered: [
          "Open with purpose. Say in one sentence what the meeting is for and who the work serves.",
          "Recall the agreements. Read the team’s agreements aloud, or name the one that matters most today.",
          "Hear from everyone once. On the main question, each person speaks once before anyone speaks twice. Offer other ways to contribute: writing, chat, or passing for now and coming back.",
          "Work in mixed pairs or trios. For part of the meeting, people work in small groups on a real piece of the task. Change the groups each time.",
          "Decide in the open. State the decision, who owns the next step, and what is still open. If input changed the decision, say how. If it could not, say why.",
          "Close with two questions. What helped everyone take part today? What is one thing to do differently next time?",
          "Rotate the roles. Guide, note taker, timekeeper, and observer rotate on a list the whole team can see. The observer watches how the meeting went and reports at the close.",
        ],
      },
      {
        heading: "Accessibility and guiding tips",
        bullets: [
          "Share the main question and materials ahead of time whenever you can.",
          "When the room is quiet, go first with something honest and brief.",
          "Keep attention on the work and the approach, not on anyone’s character.",
          "If interpreters, captioning, or assistive technology are in use, slow the pace and build in pauses.",
          "Expect the frame to feel a little formal at first. That is normal, and it eases with repetition.",
        ],
      },
      {
        heading: "Printable role rotation log",
        table: {
          headers: ["Meeting date", "Guide", "Note taker", "Timekeeper", "Observer", "One adjustment for next time"],
          rows: [
            ["", "", "", "", "", ""],
            ["", "", "", "", "", ""],
            ["", "", "", "", "", ""],
            ["", "", "", "", "", ""],
          ],
        },
      },
    ],
    relatedLinks: [
      { title: "Rotating meeting roles", href: "/r/dc-t44-rotating-meeting-roles" },
      { title: "Team discussion kits", href: "/learn/leadership/team-kits" },
      { title: "Team agreement add-on", href: "/one-dsd/workplace/practice-together/team-agreement-addon" },
    ],
  },
  {
    slug: "newcomer-conversations",
    number: 3,
    title: "Newcomer conversations guide",
    shortTitle: "Newcomer conversations",
    category: "Onboarding",
    summary: "Strengths-based welcome and one-to-one conversations with every team member so newcomers become full contributors early.",
    purpose: "Help a new team member become a known individual and a full contributor early, and help the team learn what the newcomer brings.",
    audience: "Supervisors, team leads, and teams welcoming a new member.",
    time: "First 30 to 90 days (15 to 20 minutes per colleague conversation, scheduled as work time).",
    sections: [
      {
        heading: "Step 1: Set up one-to-one conversations with every member",
        paragraphs: [
          "Arrange a short conversation between the newcomer and each person on the team. Explain the purpose to everyone: to get to know each other as colleagues and to learn how the work fits together.",
        ],
      },
      {
        heading: "Step 2: Questions the newcomer can ask each colleague",
        bullets: [
          "What do you work on, and who relies on it?",
          "What do people come to you for?",
          "What do you wish someone had told you when you started?",
          "How do you like to be asked for help?",
          "What should I know about how this team works that is not written down?",
        ],
      },
      {
        heading: "Step 3: Questions each colleague can ask the newcomer",
        bullets: [
          "What kind of work brings out your best?",
          "What have you learned elsewhere that might be useful here?",
          "How do you like to receive feedback?",
          "What would help you contribute early?",
        ],
      },
      {
        heading: "Step 4: A strengths conversation with the supervisor or lead",
        paragraphs: [
          "Ask the newcomer to describe a time they did work they were proud of, and what made it possible. Together, connect one of those strengths to a real first contribution. Share the contribution with the team when it is done.",
        ],
      },
      {
        heading: "Step 5: Close the loop and guardrails",
        bullets: [
          "Ask the newcomer what they learned from the conversations and what is still unclear; ask the team what they learned and adjust the welcome for the next person.",
          "Let people choose what to share about themselves. Do not ask anyone to speak for a group.",
          "Choose buddies and conversation partners for their role and willingness, not for a shared identity.",
          "Offer conversations in the format that works for each person: in person, by video, by phone, or in writing.",
          "Give colleagues time for these conversations as part of their regular work.",
        ],
      },
    ],
    relatedLinks: [
      { title: "Welcoming new team members", href: "/r/dc-t14-welcoming-new-team-members" },
      { title: "Naming your team’s unwritten rules", href: "/r/dc-t5-naming-your-team-s-unwritten-rules" },
    ],
  },
  {
    slug: "team-agreement-addon",
    number: 4,
    title: "Team agreement add-on for holding each other to it",
    shortTitle: "Team agreement add-on",
    category: "Accountability",
    summary: "Add behavior accountability to any team agreement: clear expectations, agreed phrases in the moment, repair, and escalation boundaries.",
    purpose: "Add to a team agreement the part that is often left out: what the team will do when an agreement slips.",
    audience: "Any team that has, or is writing, a team agreement.",
    time: "20 to 30 minutes to draft together, then 1 minute at the start of meetings.",
    sections: [
      {
        heading: "Part A: What we expect of each other",
        paragraphs: ["As a team, write three to five observable behaviors in plain words. Examples:"],
        bullets: [
          "We let people finish.",
          "We share information with everyone who needs it, at the same time.",
          "We disagree with ideas, not with people.",
          "We do not make jokes or comments at someone’s expense.",
        ],
      },
      {
        heading: "Part B: What we do in the moment",
        paragraphs: ["Agree on words anyone can use, and agree that using them helps the team. Examples:"],
        bullets: [
          "\"Can we pause? I want to make sure we heard that point.\"",
          "\"I do not think that landed the way you meant it.\"",
          "\"We agreed everyone speaks once first. Who have we not heard from?\"",
        ],
      },
      {
        heading: "Part C: What we do when we are the one who slipped",
        bullets: [
          "Acknowledge it: \"Thank you for saying so.\"",
          "Ask if needed: \"Can you tell me more about how that came across?\"",
          "Adjust: \"Here is what I will do differently.\"",
        ],
      },
      {
        heading: "Part D: What we do afterward",
        paragraphs: [
          "If something was not settled in the moment, the people involved talk privately and soon. If the team was affected, the team hears briefly that it was addressed.",
        ],
      },
      {
        heading: "Part E: What goes beyond this agreement",
        paragraphs: [
          "Some concerns are not for a team agreement. Harassment, discrimination, safety, and retaliation concerns go to the workplace’s established process. The agreement does not replace that process, and no one should be asked to resolve such a concern informally.",
        ],
      },
      {
        heading: "Part F: Keeping it alive",
        paragraphs: [
          "Read the agreement at the start of meetings. Revisit the wording whenever it stops fitting how the team works.",
        ],
      },
    ],
    relatedLinks: [
      { title: "Writing a team agreement", href: "/r/dc-t23-writing-a-team-agreement" },
      { title: "Healthy conflict on teams", href: "/r/dc-t61-healthy-conflict-on-teams" },
    ],
  },
  {
    slug: "shared-decision-review",
    number: 5,
    title: "Shared decision review",
    shortTitle: "Shared decision review",
    category: "Accountability",
    summary: "Voluntary peer review for small groups of supervisors and managers to check patterns in assignments, development, and recognition.",
    purpose: "Help supervisors and managers make fair, explainable decisions about who gets assignments, development opportunities, and recognition, and learn from each other’s patterns.",
    audience: "Small voluntary groups of two to four supervisors or managers who agree to review their decisions together.",
    time: "30 minutes monthly or quarterly.",
    sections: [
      {
        heading: "Before and at the decision",
        bullets: [
          "Write the criteria before thinking about names.",
          "Make the opportunity visible to everyone who could take it on.",
          "Keep a one-line record on paper or a local file: the work, the criteria, who was chosen, and the reason.",
        ],
      },
      {
        heading: "In the shared peer review",
        paragraphs: ["Bring a set of recent records, with names removed where practical. For each other’s decisions, ask:"],
        bullets: [
          "Were the criteria set first?",
          "Was the opportunity visible to everyone eligible?",
          "Would the reason still hold if two people were swapped?",
          "Who has not had an opportunity like this lately? What would it take to offer one?",
        ],
      },
      {
        heading: "Looking at the pattern and next steps",
        bullets: [
          "Across many decisions, who is getting stretch work, visibility, and recognition, and who is not? A single decision can be sound while the pattern is uneven.",
          "Each reviewer names one change to their own practice.",
          "Patterns larger than one supervisor go, in summary form, to the people with authority to examine them.",
          "Any individual concern goes to the workplace’s established process.",
        ],
      },
      {
        heading: "Guardrails (zero surveillance)",
        bullets: [
          "The review looks at decisions—never at anyone’s learning, views, or private reflections.",
          "Use only information the reviewers are authorized to see.",
          "Do not guess at anyone’s identity or background.",
          "Protect small groups. Do not report patterns in a way that points to one person.",
        ],
      },
      {
        heading: "Printable one-line decision record sheet",
        table: {
          headers: ["Opportunity or assignment", "Criteria set first?", "Visible to all eligible?", "Reason (swap-test check)", "Pattern note"],
          rows: [
            ["", "", "", "", ""],
            ["", "", "", "", ""],
            ["", "", "", "", ""],
            ["", "", "", "", ""],
          ],
        },
      },
    ],
    relatedLinks: [
      { title: "Supervisor course on fair assignments", href: "/r/sm-fair-assignments" },
      { title: "Research companion: How working together builds inclusion", href: "/research-and-evidence/inclusive-interactions" },
    ],
  },
  {
    slug: "loop-finder",
    number: 6,
    title: "Loop finder",
    shortTitle: "Loop finder",
    category: "Systems",
    summary: "Help a team trace how a recurring pattern feeds itself and choose one small practice to turn the loop.",
    purpose: "Help a team see how a pattern that keeps coming back feeds itself, and find the one practice most likely to turn it.",
    audience: "Any team working on a pattern it has noticed more than once.",
    time: "25 to 35 minutes.",
    sections: [
      {
        heading: "Seven steps to map and turn a loop",
        ordered: [
          "Name the pattern in one sentence, without naming or blaming a person (for example: \"The same few people speak in our meetings\").",
          "Trace what happens next in four boxes: What happens? → How do people respond? → What do others conclude from that response? → What gets decided next because of that conclusion?",
          "Close the loop by drawing an arrow from the last box back to the first. Ask: does the last step make the first step more likely?",
          "Circle the arrows the team has influence over.",
          "Choose one turning point: one small practice that would change one circled arrow.",
          "Expect a delay. Loops took time to form and take time to turn. Agree on what the team would notice first if the practice were working.",
          "Look again. Return to your printed sheet after using the practice across several meetings.",
        ],
      },
      {
        heading: "A worked example",
        table: {
          headers: ["Step in the loop", "What it looks like"],
          rows: [
            ["What happens", "A few people speak most in meetings."],
            ["How people respond", "Decisions reflect the ideas that were voiced."],
            ["What others conclude", "\"My input does not change anything here.\""],
            ["What gets decided next", "Those people speak less, and the few speak more."],
            ["Turning point", "Everyone speaks once before anyone speaks twice, and the guide says how input shaped the decision."],
          ],
        },
      },
      {
        heading: "Common loops and practices that turn them",
        table: {
          headers: ["Loop", "How it feeds itself", "A practice that turns it"],
          rows: [
            ["Staying with the familiar", "People work with those they know, stay less comfortable with others, and keep working with those they know.", "Change pairs and small groups each time."],
            ["\"Not ready yet\"", "Someone gets fewer stretch tasks, builds less visible experience, and is judged less ready.", "Criteria first, visible opportunities, shared decision review."],
            ["The safe choice", "A familiar person gets the visible task, does well, and becomes the obvious choice next time.", "Rotate visible roles; pair a familiar person with someone new to the task."],
            ["\"They only got it because\"", "A decision is seen as favoring someone, their work is doubted, they pull back, and the doubt seems confirmed.", "Practices open to everyone; reasons explained in terms of the work."],
            ["Quiet after a slip", "A hurtful comment goes unaddressed, people conclude it is not safe to raise things, and the next one goes unaddressed.", "Agreed words for speaking up; a simple way to respond and repair."],
          ],
        },
      },
    ],
    relatedLinks: [
      { title: "Gossip, cliques, and exclusion", href: "/r/dc-t70-gossip-cliques-and-exclusion" },
      { title: "Naming your team’s unwritten rules", href: "/r/dc-t5-naming-your-team-s-unwritten-rules" },
      { title: "Intergroup Contact: Conditions, Power, and Unintended Effects", href: "/r/div-a09-intergroup-contact" },
    ],
  },
  {
    slug: "focus-on-the-work",
    number: 7,
    title: "Words that keep the focus on the work",
    shortTitle: "Words for the work",
    category: "Framing",
    summary: "Plain language for introducing inclusive team practices with both the work reason and the fairness reason visible.",
    purpose: "Help leaders and teams introduce inclusive practices in a way that invites people in—giving both reasons every time: the practice helps the work, and it is fair.",
    audience: "Supervisors, team leads, facilitators, and anyone introducing a team practice.",
    time: "5-minute reference before a meeting or announcement.",
    sections: [
      {
        heading: "Framing shifts that invite everyone in",
        table: {
          headers: ["Instead of", "Try", "Why"],
          rows: [
            ["\"This is a diversity exercise.\"", "\"This is how we make sure we hear what everyone knows before we decide.\"", "Ties the practice to the task everyone shares."],
            ["\"You have to do this.\"", "\"Here is a practice we would like to try, and why. We will check together whether it helps.\"", "Invitation and shared review work better than pressure."],
            ["\"We need to include certain people more.\"", "\"We need everyone who does this work to shape this decision.\"", "Applies to all members and singles out no one."],
            ["\"Diversity makes us perform better.\"", "\"Everyone here belongs here. We do our best work when each person can contribute fully.\"", "Values people for themselves, not as a means to results."],
            ["\"Rotating roles is about fairness.\"", "\"Rotating roles helps the team and it is fair. Everyone learns the role, and no one carries it alone.\"", "States both reasons clearly."],
            ["\"We already did the training.\"", "\"We are still practicing, and we will keep looking at how it is going.\"", "Change comes from repetition."],
            ["\"Nobody has complained, so we are fine.\"", "\"Let us ask, in more than one way, how this is working for people.\"", "Silence is not agreement."],
          ],
        },
      },
    ],
    relatedLinks: [
      { title: "Six practices team conversation", href: "/one-dsd/workplace/practice-together/six-practices-conversation" },
      { title: "Research companion: How working together builds inclusion", href: "/research-and-evidence/inclusive-interactions" },
    ],
  },
];

export function practiceSheetBySlug(slug: string): PracticeSheet | undefined {
  return PRACTICE_TOGETHER_SHEETS.find(sheet => sheet.slug === slug);
}
