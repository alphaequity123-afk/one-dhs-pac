import { describe, expect, it } from "vitest";
import { cases } from "../lib/guided/cases";
import {
  activityRows, employeeCulture, goalNames, goalSections, pathFor, policy,
  resourceGroups, steps, tasks, toolkit, workPlan, type Step,
} from "../lib/guided/catalog";
import { templates } from "../lib/guided/templates";

// Check the mapping from each task to at least one relevant goal and a companion tool.
const pathways = [
  ["notice", 6, "/practice/plain-language"],
  ["reminders", 1, "/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision"],
  ["meeting", 2, "/minnesota-communities/prepare"],
  ["opportunity", 3, "/one-dsd/workplace/practice"],
  ["hiring", 3, "https://dhs.peopleaccessculture.com/areas/employee-culture"],
  ["procurement", 5, "/learn/adsa-goals#procurement"],
  ["disparities", 1, "/decisions/interpret-pattern"],
  ["resistance", 4, "/staff-scenarios/team-access-concern"],
  ["training", 4, "/learn/leadership/team-kits"],
  ["conversation", 2, "/culture-navigator"],
] as const;

describe("One DSD curriculum", () => {
  it("pairs every task with a case and a work product", () => {
    const ids = pathways.map(([id]) => id).sort();
    for (const collection of [tasks, cases, templates]) {
      expect(Object.keys(collection).sort()).toEqual(ids);
    }
  });

  it("keeps each ADSA goal paired with its video and a relevant task", () => {
    expect(goalNames.map((name, i) => [name, goalSections[i]])).toEqual([
      ["Eliminate Disparities", "disparities"],
      ["Community Engagement", "engagement"],
      ["Hiring and Retention", "retention"],
      ["Learning and Development", "development"],
      ["Contracts and Procurement", "procurement"],
      ["Communication and Accessibility", "communication"],
    ]);
    const covered = new Set(Object.values(tasks).flatMap(task => task.goals));
    expect([...covered].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("preserves direct policy, toolkit, goal plan and Employee Culture links", () => {
    expect(policy).toBe("https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf");
    expect(toolkit).toBe("/learn/equity-toolkit");
    expect(workPlan).toBe("/learn/equity-toolkit/goals#equity-work-plan");
    expect(employeeCulture).toBe("https://dhs.peopleaccessculture.com/areas/employee-culture");
    const library = Object.values(resourceGroups).flat();
    expect(library.map(([, href]) => href)).toEqual(expect.arrayContaining([policy, toolkit, workPlan, employeeCulture]));
    for (const [label, href] of [...library, ...Object.values(tasks).flatMap(task => task.links), ...activityRows]) {
      expect(label.trim()).not.toBe("");
      expect(href).not.toMatch(/\s|\\|undefined|\.\./);
      if (!href.startsWith("https:")) expect(href).toMatch(/^\/[a-z]/);
      else expect([policy, employeeCulture]).toContain(href);
    }
  });

  it("covers all 30 decisions with distinct feedback", () => {
    const choices = Object.values(cases).flatMap(c => c.choices);
    expect(new Set(choices.map(c => c.feedback.trim())).size).toBe(30);
  });

  it("distinguishes fictional notice details from an empty work product", () => {
    const { story, compare } = cases.notice;
    expect(story).toContain("Send the requested paperwork");
    expect(compare).toMatch(/renewal form/i);
    expect(compare).toMatch(/May 10/);
    expect(compare).toMatch(/call/i);
    expect(templates.notice.compose({})).not.toMatch(/May 10|renewal form/i);
  });

  it.each([
    ["notice", "action", "Send the requested paperwork.", /form|document/i],
    ["reminders", "evidence", "Count texts delivered.", /attend|reschedule/i],
    ["meeting", "decision", "The hours have already been finalized.", /influence|shape/i],
    ["opportunity", "criteria", "A reliable person.", /observable/i],
    ["hiring", "evidence", "Good eye contact.", /style|observable/i],
    ["procurement", "alternative", "Remove the requirement.", /procurement/i],
    ["disparities", "hypothesis", "The numbers prove a delay.", /possible|explanation/i],
    ["resistance", "request", "Ask someone to do this someday.", /decision point/i],
    ["training", "practice", "Present a response aloud.", /written/i],
    ["conversation", "check", "Do you understand?", /speaker|summariz/i],
  ] as const)("suggests a specific improvement for %s without changing the draft", (id, key, input, prompt) => {
    const template = templates[id];
    const draft = Object.fromEntries(template.fields.map(field => [field.id, field.example]));
    draft[key] = input;
    expect(template.checks(draft).join(" ")).toMatch(prompt);
    expect(template.compose(draft)).toContain(input);
  });
});

for (const [id, goal, resource] of pathways) {
  describe(id, () => {
    const task = tasks[id];
    const item = cases[id];
    const template = templates[id];

    it("connects the lesson to decisions, role-specific actions and follow-up", () => {
      for (const text of [
        task.title, task.product, task.consider, task.verify, task.outcome,
        item.principle, item.lesson, item.story, item.question, item.staff, item.leader, item.compare,
      ]) expect(text.trim()).not.toBe("");
      expect(item.staff).not.toBe(item.leader);
      expect(item.choices).toHaveLength(3);
      expect(new Set(item.choices.map(choice => choice.action.trim())).size).toBe(3);
      for (const choice of item.choices) {
        expect(choice.action.trim()).not.toBe("");
        expect(choice.feedback.trim()).not.toBe("");
        expect(choice.feedback).not.toBe(choice.action);
        expect(choice.feedback).not.toBe(item.compare);
      }
    });

    it("offers direct staff and leadership routes for every step", () => {
      expect(task.goals).toContain(goal);
      expect(task.links.map(([, href]) => href)).toContain(resource);
      const stages: Step[] = ["learn", "practice", "plan", "act", "review"];
      for (const step of stages) {
        const url = "/pathways/" + id + "/" + step;
        expect(steps[step]).toBeTruthy();
        expect(pathFor(id, step)).toBe(url);
        expect(pathFor(id, step, true)).toBe(url + "?role=leader");
        if (step !== "review") expect(activityRows.filter(([, href]) => href === url)).toHaveLength(1);
      }
    });

    it("produces a usable example from unique, labeled fields", () => {
      const { fields, compose, checks } = template;
      expect(fields.length).toBeGreaterThan(1);
      expect(new Set(fields.map(field => field.id)).size).toBe(fields.length);
      const example = Object.fromEntries(fields.map(field => [field.id, field.example]));
      const result = compose(example);
      for (const field of fields) {
        for (const text of [field.id, field.label, field.hint, field.example]) expect(text.trim()).not.toBe("");
        expect(result).toContain(field.example);
      }
      expect(checks(example)).toEqual([]);
      expect(result).not.toMatch(/\[.+?\]|\bundefined\b/);
    });

    it("flags incomplete work without borrowing example text or unrelated entries", () => {
      const { fields, compose, checks } = template;
      const first = fields[0].id;
      const blank = compose({});
      expect(checks({}).length).toBeGreaterThan(0);
      expect(compose({ [first]: " \n " })).toEqual(blank);
      for (const field of fields) expect(blank).not.toContain(field.example);
      const partial = { [first]: "  My draft  ", unrelated: "Exclude this" };
      expect(compose(partial)).toContain("My draft");
      expect(compose(partial)).not.toMatch(/Exclude this|undefined|null/);
      expect(checks(partial).length).toBeGreaterThan(0);
      const example = Object.fromEntries(fields.map(field => [field.id, field.example]));
      for (const field of fields) {
        const incomplete = { ...example, [field.id]: " " };
        expect(checks(incomplete).join(" ")).toMatch(/missing/i);
        expect(compose(incomplete)).not.toContain(field.example);
      }
      expect(checks({ ...example, [first]: "[insert here]" }).join(" ")).toMatch(/placeholder/i);
    });
  });
}
