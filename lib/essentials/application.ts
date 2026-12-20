import { paths, type View } from "./content.ts";

type Situation = {
  id: string;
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
      id: "notice", title: "What did Denise tell us?",
      story: "Denise records neighbors’ stories in Saint Paul. She always plays an interview back so the speaker can make corrections. Now she wants that same courtesy. She called her county eligibility worker at lunch to ask how to send a pay stub for her Medical Assistance renewal. The worker finds her message. The pay stub is still missing. What should the note say?",
      choices: [
        ["No response. Send another request.", "A second request may repeat the problem. The call shows Denise responded. What question still needs an answer?"],
        ["Denise called about sending a pay stub. Document still needed.", "This keeps both facts visible. Ask which contact method works, explain the available submission options and confirm the next step."]
      ],
      act: "Read a sample notice aloud. Separate what the person already did from what is still needed. Name who will follow up and when.",
      check: "Can someone tell you what to send, how to send it and where to get help?", learn: "communities"
    },
    {
      id: "partners", title: "What can community partners still change?",
      story: "Local organizers have run evening listening sessions for years. Your team is preparing a service change. The organizers ask which decisions are still open.",
      choices: [
        ["Share the finished plan at their next session.", "An update can be useful. It gives people little influence over decisions already made. Identify what can still change."],
        ["Ask organizers to shape the options before the deadline.", "Explain the constraints and offer accessible ways to contribute. Agree on how you will report what changed."]
      ],
      act: "Before inviting partners, identify one open decision, the decision maker and a date for reporting back.",
      check: "Ask partners whether they can see where their advice affected the outcome.", learn: "communities"
    },
    {
      id: "lead", title: "Who gets a chance to lead?",
      story: "A supervisor needs someone to lead a project. The same two people usually volunteer during the morning huddle. Several colleagues work later shifts.",
      choices: [
        ["Pick the first person who volunteers.", "That is quick, but attendance may be deciding who gets experience. Check who could hear the invitation."],
        ["Share the criteria across shifts and set a response window.", "That opens the opportunity. Discuss workload and support before making the assignment."]
      ],
      act: "Use written criteria for the next opportunity. Invite interest across shifts and explain the selection.",
      check: "Review who had a chance to participate and ask what made it easier or harder.", learn: "leadership"
    },
    {
      id: "access", title: division ? "Who decides how support fits?" : "Can a person finish the renewal?",
      story: division ? "A community garden coordinator wants support scheduled around planting days. A provider offers the usual weekday slot. What would you ask first?" : "Your team is revising a renewal form. A parent can photograph a document on a phone but cannot complete the upload. What should the team examine?",
      choices: division ? [
        ["Can the garden change its schedule?", "That places the burden on the person before anyone has explored other support times."],
        ["What times matter to you, and which options should we explore?", "Start with the person’s priorities. Explain actual availability and agree on who will follow up."]
      ] : [
        ["Count how many people opened the form.", "Opening a form tells you little about whether people can complete it. Look for where attempts stop."],
        ["Try the upload with phone users and compare other ways to submit.", "Include people who use assistive technology. Ask what worked and which options they could use."]
      ],
      act: division ? "Document the person’s preferred times separately from provider availability. Agree on a follow-up date." : "Test a fictional renewal on a phone. Record where the process stops and assign someone to verify an alternative.",
      check: division ? "Did the agreed support make participation possible?" : "Can people complete the task and confirm receipt?", learn: "learn"
    }
  ];
}

// Ordinary links and native disclosures also work without client scripts.
export function application(view: View, division: boolean, href: (path: string) => string, esc: (value: string) => string) {
  const cases = situations(division);
  const link = (target: View, label: string, id = "") =>
    '<a href="' + href(paths[target]) + (id ? "#" + id : "") + '">' + esc(label) + '</a>';
  const policy = '<a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">DHS Equity Policy (PDF)</a>';
  const toolkit = '<a href="' + href("/learn/equity-toolkit") + '">Equity Analysis Toolkit</a>';
  const topics: Partial<Record<View, number>> = { communities: 0, areas: 1, leadership: 2, workplace: 2, learn: 3, start: 1, inside: 2, amplify: 2 };
  const focus = topics[view];
  if (view !== "practice" && view !== "work") {
    if (focus === undefined) return "";
    const c = cases[focus];
    return '<p class="note">' + link("practice", "Practice · " + c.title, "pac-try-" + c.id) + ' · ' +
      link("work", "Act on this decision", "pac-act-" + c.id) + '</p>';
  }
  const practice = view === "practice";
  const rows = cases.map(c => {
    const choices = c.choices.map(([option, feedback]) =>
      '<details class="choice" name="response-' + c.id + '"><summary>' + esc(option) + '</summary><p>' + esc(feedback) + '</p></details>').join("");
    const body = practice
      ? '<p>' + esc(c.story) + '</p><h3>Which response would you try?</h3>' + choices + '<p>' + link("work", "Act on this decision", "pac-act-" + c.id) + '</p>'
      : '<p>' + esc(c.act) + '</p><h3>Check the effect</h3><p>' + esc(c.check) + '</p><p>' + link("practice", "Try the situation", "pac-try-" + c.id) + '</p>';
    return '<details><summary id="' + (practice ? 'pac-try-' : 'pac-act-') + c.id + '">' + esc(c.title) + '</summary><div class="case">' + body + '<p>' + link(c.learn, c.learn === "communities" ? "Explore Minnesota communities" : c.learn === "leadership" ? "Explore leadership" : "Explore learning pathways") + '</p></div></details>';
  }).join("");
  return '<section class="section" aria-labelledby="apply-title"><h2 id="apply-title">' +
    (practice ? 'Practice a decision' : 'Act on what you learned') + '</h2><p>' +
    (practice ? 'Choose a fictional situation. Open a response to see how it could affect someone.' : 'Choose a next step for your work. Agree on who will follow up and when.') +
    '</p><div class="practice-list">' + rows + '</div><p>For a change to a policy, budget or process, use the ' + toolkit + ' to consider who is affected, involve them and compare options. Follow the ' + policy + ' for required review.</p></section>';
}
