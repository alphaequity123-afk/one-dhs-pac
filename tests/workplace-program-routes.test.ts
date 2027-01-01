import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkplaceProgram, amplifyViews } from "../components/workplace-program";
import { amplifyActivities, teamActivities } from "../lib/workplace/activities";

describe("division participation", () => {
  it.each([
    ["amplify", undefined, "Amplify Equity", "/one-dsd/amplify/book-club"],
    ["amplify", "gatherings", "Gathering ideas", "/one-dsd/amplify/discussion"],
    ["amplify", "mentoring", "Mentoring and peer learning", "/one-dsd/workplace/project-practice"],
    ["amplify", "materials", "Resources for a conversation", "/one-dsd/team/listening"],
    ["team", undefined, "One DSD Team", "/one-dsd/team/resource-selections"],
  ] as const)("shows a way to take part on %s/%s", (program,view,title,link) => {
    const html = renderToStaticMarkup(WorkplaceProgram({program,view}));
    expect(html).toContain(title);
    expect(html).toContain("Disability Services Division");
    expect(html).toContain('href="/one-dsd/workplace"');
    expect(html).toContain('href="' + link + '"');
    expect(html).not.toMatch(/Current invitations, membership|RACI|blueprint|href="\/start"/i);
  });
  for (const [program, activities] of [["amplify",amplifyActivities],["team",teamActivities]] as const) {
    for (const [view, activity] of Object.entries(activities)) {
      it("opens " + view + " with its own example and optional draft", () => {
        if (program === "amplify") expect(amplifyViews).toContain(view);
        else expect(amplifyViews).not.toContain(view);
        const html = renderToStaticMarkup(WorkplaceProgram({program,view}));
        expect(html).toContain(activity.title);
        expect(html).toContain(activity.example);
        expect(html).toContain("Save a copy");
        expect(html).toContain("data-private");
        expect(html).not.toMatch(/<form|type="submit"|required=|RACI|blueprint/);
        const draftIds = Array.from(html.matchAll(/<textarea\b[^>]*\bid="([^"]+)"/g), match => match[1]);
        expect(draftIds).toHaveLength(activity.fields.length);
        expect(new Set(draftIds).size).toBe(activity.fields.length);
        for (const id of draftIds) expect(html).toContain(`<label for="${id}">`);
      });
    }
  }
});
