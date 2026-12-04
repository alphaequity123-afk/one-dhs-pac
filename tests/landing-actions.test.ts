import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LandingActions } from "@/components/landing-actions";
import { finderTasks } from "@/lib/task-finder";
import { currentUnit } from "@/lib/unit";

describe("landing task navigation", () => {
  for (const id of ["dhs", "dsd"]) it(`provides direct actions and retains every recommendation for ${id}`, () => {
    const tasks = finderTasks(currentUnit(id));
    const html = renderToStaticMarkup(createElement(LandingActions, { tasks }));
    const nav = html.split("</nav>")[0];
    expect((nav.match(/<a /g) ?? []).length).toBe(6);
    for (const task of tasks) {
      expect(nav).toContain(`href="${task.picks[0].href}"`);
      for (const pick of task.picks) expect(html).toContain(`href="${pick.href}"`);
    }
    expect(html).toContain("<details");
    expect(html).toContain("More options for these tasks");
    expect(html).not.toContain("<button");
    expect((html.match(/aria-hidden="true"/g) ?? []).length).toBe(6);
  });
});
