import type { FinderTask } from "@/components/task-finder";
import type { Unit } from "@/lib/unit";
import { equityToolkitHref } from "@/lib/unit-redirects";

/** Tasks for the home-page finder (owner decision 2026-11-22). Each points to the places that help most. */
export function finderTasks(unit: Unit): FinderTask[] {
  const leadership = `${unit.short} Leadership`;
  const practiceHub = unit.id === "dsd" ? "/practice/disability" : "/learn";
  return [
    { id: "meeting", label: "Plan a meeting with a community", picks: [
      { title: "Prepare for a conversation", text: "Get a plan with questions to ask and access arrangements to make.", href: "/minnesota-communities/prepare" },
      { title: "Check your assumptions", text: "Twelve common assumptions, and what tends to be true instead.", href: "/minnesota-communities/assumptions" },
      { title: unit.calendar, text: "Check the date against observances and holidays.", href: "/calendar" },
    ] },
    { id: "notice", label: "Write a notice or letter", picks: [
      { title: "Rewrite it in plain language", text: "Practice turning dense notice language into words people can act on.", href: "/practice/plain-language" },
      { title: "Prepare for a conversation", text: "Plan a review of your draft with the people who will read it.", href: "/minnesota-communities/prepare" },
    ] },
    { id: "lead", label: "Lead or support my team", picks: [
      { title: leadership, text: "Explore leadership styles and how each one affects your team.", href: "/learn/leadership" },
      { title: "Which styles do you reach for?", text: "Six quick situations that point to styles worth exploring.", href: "/learn/leadership#find-a-style" },
      { title: "Team discussion kits", text: "A printable 20-minute discussion for your next team meeting.", href: "/learn/leadership/team-kits" },
    ] },
    { id: "decision", label: "Review a decision or policy for fairness", picks: [
      ...(unit.id === "dsd" ? [{ title: "Review a decision for equity", text: "Compare options and identify whose input could change the decision.", href: "/equity-review" }] : []),
      { title: "Equity Analysis Toolkit", text: "Learn the six steps through a service access example.", href: equityToolkitHref(unit.id) },
      { title: unit.id === "dsd" ? "Practice guides" : "Learn", text: unit.id === "dsd" ? "Guides for real decisions, with scenarios and feedback." : "Courses and pathways for your role.", href: practiceHub },
    ] },
    { id: "learn", label: "Find learning for my role", picks: [
      { title: "Your work", text: "Learning and resources for your responsibilities.", href: unit.id === "dsd" ? "/learn?view=role#roles" : "/work" },
      { title: "Learn", text: "Courses, pathways and readings.", href: "/learn" },
    ] },
    { id: "question", label: "Get an answer to a question", picks: [
      { title: "Ask", text: "Ask a question in your own words and get a clear answer with sources.", href: "/ask" },
      { title: "How to use this site", text: "A quick tour of where everything is.", href: "/user-guide" },
    ] },
  ];
}
