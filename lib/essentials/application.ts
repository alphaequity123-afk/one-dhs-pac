import { paths, type View } from "./content.ts";

type Situation = {
  id: "access" | "partners" | "notice" | "lead";
  title: string;
  story: string;
  choices: [string, string][];
  act: string;
  check: string;
  learn: View;
};

export function situations(division: boolean): Situation[] {
  return [
    {
      id: "notice", title: "A renewal document is still missing",
      story: "Denise records neighbors’ stories in Saint Paul. She always plays an interview back so the speaker can make corrections. Now she wants that same courtesy. She called her county eligibility worker at lunch to ask how to send a pay stub for her Medical Assistance renewal. The worker finds her message. The pay stub is still missing. What should the note say?",
      choices: [
        ["No response. Send another request.", "A second request may repeat the problem. The call shows Denise responded. What question still needs an answer?"],
        ["Denise called about sending a pay stub. Document still needed.", "This keeps both facts visible. Ask which contact method works, explain the available submission options and confirm the next step."]
      ],
      act: division ? "Denise called about sending a pay stub for her Medical Assistance renewal. Record her call and keep the document marked as needed. Ask how to reach her, explain the available ways to send it and agree on who will confirm receipt." : "Acknowledge the call, explain the available ways to send the document and agree on how to confirm receipt.",
      check: division ? "Did Denise get confirmation? If the document is still missing, check where the handoff stalled and let her know when to expect an update." : "Did the document reach the right place, and did the person get confirmation in a format they could use?", learn: "communities"
    },
    {
      id: "partners", title: "Community input before a decision",
      story: "Local organizers have run evening listening sessions for years. Your team is preparing a service change. The organizers ask which decisions are still open.",
      choices: [
        ["Share the finished plan at their next session.", "An update can be useful. It gives people little influence over decisions already made. Identify what can still change."],
        ["Ask organizers to shape the options before the deadline.", "Explain the constraints and offer accessible ways to contribute. Agree on how you will report what changed."]
      ],
      act: "Before inviting partners, identify one open decision, the decision maker and a date for reporting back.",
      check: division ? "Show organizers which suggestions changed the service plan. Explain what stayed the same and why. Ask what the summary missed while there’s still time to correct it." : "Ask partners whether they can see where their advice affected the outcome.", learn: "communities"
    },
    {
      id: "lead", title: "A chance to lead across shifts",
      story: "A supervisor needs someone to lead a project. The same two people usually volunteer during the morning huddle. Several colleagues work later shifts.",
      choices: [
        ["Pick the first person who volunteers.", "That is quick, but attendance may be deciding who gets experience. Check who could hear the invitation."],
        ["Share the criteria across shifts and set a response window.", "That opens the opportunity. Discuss workload and support before making the assignment."]
      ],
      act: "Use written criteria for the next opportunity. Invite interest across shifts and explain the selection.",
      check: division ? "Who heard about the opportunity, who applied and who got to lead? Compare shifts and ask what made it easier or harder to take part." : "Review who had a chance to participate and ask what made it easier or harder.", learn: "leadership"
    },
    {
      id: "access", title: division ? "When the time offered doesn’t work" : "Can a person finish the renewal?",
      story: division ? "A community garden coordinator uses disability supports to plant with neighbors on Fridays. The provider offers Tuesday support. “Tuesday won’t work. I still need help on Friday.” What belongs in the support note?" : "Your team is revising a renewal form. A parent can photograph a document on a phone but cannot complete the upload. What should the team examine?",
      choices: division ? [
        ["Support declined.", "That wording could close an open request. The coordinator declined Tuesday and still wants support on Friday."],
        ["Tuesday doesn’t work. Friday support is still requested.", "The request stays visible. Ask what time planting starts and when the coordinator would like an update."]
      ] : [
        ["Count how many people opened the form.", "Opening a form tells you little about whether people can complete it. Look for where attempts stop."],
        ["Try the upload with phone users and compare other ways to submit.", "Include people who use assistive technology. Ask what worked and which options they could use."]
      ],
      act: division ? "Read the note back. Confirm who will check Friday availability and when they will call, even if the answer is still pending." : "Test a fictional renewal on a phone. Record where the process stops and assign someone to verify an alternative.",
      check: division ? "Ask the coordinator whether support arrived in time to plant with neighbors. If it didn’t, agree on what to try next and who will follow up." : "Can people complete the task and confirm receipt?", learn: "learn"
    }
  ];
}

// Ordinary links and native disclosures also work without client scripts.
export function application(view: View, division: boolean, href: (path: string) => string, esc: (value: string) => string) {
  const cases = situations(division);
  const link = (target: View, label: string, id = "") =>
    '<a href="' + href(paths[target]) + (id ? "#" + id : "") + '">' + esc(label) + '</a>';
  const policy = '<a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">DHS Equity Policy (PDF)</a>';
  const toolkit = division ? '<a href="' + href('/equity-review') + '">guided equity review</a>' : '<a href="' + href("/learn/equity-toolkit/resources") + '">Equity Analysis Toolkit</a>';
  const ordered = division ? [...cases.filter(c => c.id === "access"), ...cases.filter(c => c.id !== "access")] : cases;
  const equityQuestions: Record<string, string> = {
    access: division ? "When requests close after one scheduling offer, what might an overall rate hide about people who share a disability but differ in race or gender? Check with people affected and protect small groups from identification." : "Could people using a phone and a screen reader submit a document and get confirmation in their preferred language? Ask where the process stopped.",
    notice: "Would a translated notice work for someone who also uses a screen reader? Ask which language and format work together, then verify the person can use the submission method.",
    partners: "Whose experience might still be missing at an accessible evening meeting? Ask rural residents with disabilities who need interpretation whether the timing, transportation and language options work together.",
    lead: "An invitation reached every shift. Did colleagues who need accommodations have equal time to respond? Ask how disability, gender and caregiving responsibilities shaped access to the opportunity."
  };
  const modules = {
    access: [division ? "Person-centered support starts with what the person wants to do and when." : "Access means being able to complete a task from start to finish.", division ? "A garden coordinator needs disability support to plant with neighbors on Friday. The offered time on Tuesday will not work. Declining a time leaves the request for support open." : "A parent can photograph a document on a phone but cannot attach it to the renewal form.", division ? "A support note with the requested day, who will call and when." : "A tested submission option and a way to confirm receipt."],
    notice: ["Clear communication means a person can find the next step and confirm it worked.", "Denise called to ask how to send a pay stub. An outstanding document and an unanswered request for help can exist at the same time.", "A record of the call, the missing document and the agreed way to confirm receipt."],
    partners: ["Community engagement gives people a say while a decision can still change.", "Organizers need to know which decisions are open before they can advise on options.", "A decision record showing what partners proposed, what changed and why."],
    lead: ["Fair access to development means everyone eligible has a real chance to take part.", "A morning invitation can make a colleague’s schedule look like a lack of interest.", "An invitation with written criteria, a response window and an explanation of the selection."]
  } satisfies Record<Situation["id"], string[]>;
  const topics: Partial<Record<View, number>> = { communities: 0, areas: 1, leadership: 2, workplace: 2, learn: 3, start: 1, inside: 2, amplify: 2 };
  const focus = topics[view];
  if (view !== "practice" && view !== "work") {
    if (focus === undefined) return "";
    const c = cases[focus];
    if (view === "learn") {
      const intro = (item: Situation) => {
        const [purpose, idea] = modules[item.id];
        return '<p><strong>' + esc(purpose) + '</strong> ' + esc(idea) + '</p><p>' +
          link("practice", division && item.id === "access" ? "Compare two support notes" : "Compare responses", "pac-try-" + item.id) + ' · ' +
          link("work", division && item.id === "access" ? "Check whether Friday support arrived" : "Plan and check the outcome", "pac-act-" + item.id) + '</p>';
      };
      return '<section class="section" id="support-example"><h2>' + esc(c.title) + '</h2>' + intro(c) +
        '<div class="practice-list">' + ordered.filter(item => item !== c).map(item =>
          '<details><summary id="learn-' + item.id + '">' + esc(item.title) + '</summary>' + intro(item) + '</details>').join("") + '</div></section>';
    }
    return (division ? '<p class="note" id="example-' + c.id + '" tabindex="-1">' : '<p class="note">') + link("practice", "Practice · " + c.title, "pac-try-" + c.id) + ' · ' +
      link("work", "Act on this decision", "pac-act-" + c.id) + '</p>';
  }
  const practice = view === "practice";
  const rows = ordered.map(c => {
    const choices = c.choices.map(([option, feedback]) =>
      '<details class="choice" name="response-' + c.id + '"><summary>' + esc(option) + '</summary><p>' + esc(feedback) + '</p></details>').join("");
    const examples: Record<string, string> = {
      access: division ? "Friday support requested. Tuesday does not work. To confirm — available times and who will call back. After Friday, ask whether the coordinator could plant with neighbors." : "A phone upload stopped before submission. To confirm — which alternative works and how the applicant can verify receipt.",
      notice: "The caller asked how to send a pay stub. The document is still needed. To confirm — preferred contact method, submission options and who will check receipt.",
      partners: "Meeting times are still open for discussion. To confirm — who will decide, how partners can contribute and when they will hear what changed.",
      lead: "Share the criteria with every shift before selection. To confirm — who had time to respond and what support the selected colleague needs."
    };
    const note = examples[c.id]
      ? '<details class="choice"><summary>Sample follow-up note</summary><p>' + esc(examples[c.id]) + '</p></details>'
      : "";
    const [purpose, , output] = modules[c.id];
    const followUp = '<p>' + esc(c.act) + '</p><p><strong>What to prepare</strong> · ' + esc(output) + '</p>' +
      note + '<h3>Check the effect</h3><p>' + esc(c.check) + '</p><p>' + esc(equityQuestions[c.id]) + '</p>';
    const exercise = '<p>' + esc(c.story) + '</p>' + choices;
    const body = '<p><strong>' + esc(purpose) + '</strong></p>' + (practice
      ? exercise + '<details class="choice"><summary>See the follow-up and outcome</summary>' + followUp + '</details><p>' + link("work", "Act on this decision", "pac-act-" + c.id) + '</p>'
      : '<details class="choice"><summary>Review the situation and compare responses</summary>' + exercise + '</details>' + followUp + '<p>' + link("practice", "Try the situation", "pac-try-" + c.id) + '</p>');
    const related: Record<string, [View, string, string]> = {
      notice: ["communities", "Renewal example in Communities", "example-notice"],
      partners: ["start", "Community input in Begin with equity", "example-partners"],
      lead: ["leadership", "Shift opportunities in Leadership", "example-lead"],
      access: ["learn", "Return to the garden example in Learn", "support-example"]
    };
    const context = division ? link(...related[c.id]) : practice ? "" :
      link(c.learn, c.learn === "communities" ? "Explore Minnesota communities" : c.learn === "leadership" ? "Explore leadership" : "Explore learning pathways");
    return '<details><summary id="' + (practice ? 'pac-try-' : 'pac-act-') + c.id + '">' + esc(c.title) + '</summary><div class="case">' + body + (context ? '<p>' + context + '</p>' : '') + '</div></details>';
  }).join("");
  return '<section class="section" aria-labelledby="apply-title"><h2 id="apply-title">' +
    (practice ? 'Practice a decision' : 'Act on what you learned') + '</h2><p>' +
    (division ? (practice ? 'Compare two responses and see what each could mean for the person involved.' : 'Choose a situation. Decide who will follow up and how to tell whether the change helped.') : practice ? 'Choose a situation and compare the effects of each response.' : 'Choose a situation to plan your follow-up.') +
    '</p><div class="practice-list">' + rows + '</div><p>For a change to a policy, budget or process, use the ' + toolkit + ' to consider who is affected, involve them and compare options. Follow the ' + policy + ' for required review.</p></section>';
}
