import type { StaffDecision } from "./staff-decisions";

export type GuidedTask = Pick<StaffDecision, "id"> & {
  output: string;
  steps: readonly [string, string, string];
  labels: readonly [string, string, string];
};

type Scenario = {
  slug: string;
  title: string;
  situation: string;
  question: string;
  family: string;
  program: string;
  task: GuidedTask;
  image: string;
};
export const staffScenarios: readonly Scenario[] = [
  {
    slug: "team-access-concern",
    title: "Respond to an access concern in a team meeting",
    situation: "At a team meeting, a colleague says people who need another way to submit information are getting stuck. You are the supervisor. What would you ask before promising a fix?",
    family: "supervisors",
    program: "",
    image: "/images/home/learn.jpg",
    question: "How can I follow up on a team member’s access concern without assuming what caused it?",
    task: {
      id: "handoff", output: "Your follow-up note",
      labels: ["Opening question", "Action and owner", "Report back"],
      steps: [
        "Write the question you would ask your colleague. What would help you understand the barrier without asking for case details?",
        "What is one action you could take? Name the role that can act and what they still need to learn from people affected.",
        "Who will report back to the colleague, by when, and how will you check whether the change helped?"
      ]
    }
  },
  {
    slug: "cfss-notice",
    title: "Revise a CFSS notice",
    situation: "Partners keep calling about which document to send for Community First Services and Supports (CFSS). A fictional draft says, “Send the requested paperwork.” Prepare a revision for the program owner to review.",
    family: "policy-program",
    program: "Community First Services and Supports (CFSS)",
    image: "/images/home/apply-a-tool.jpg",
    question: "What source can I check before revising a program notice?",
    task: {
      id: "revise-guidance", output: "Your revision note",
      labels: ["Instruction and reader", "Source and what to confirm", "Revision and reviewer"],
      steps: [
        "Which words leave the partner guessing, and what action does the reader need to take?",
        "Name the source and section you would consult. Which document, deadline or submission detail still needs confirmation?",
        "Draft the revised instruction and name the role that should review it. Use brackets for anything the program owner still needs to confirm."
      ]
    }
  }
];
export const cfssSummarySlug = "community-first-services-and-supports-and-personal-care-assistance-policy-summar";
