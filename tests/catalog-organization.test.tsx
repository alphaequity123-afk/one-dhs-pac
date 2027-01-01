import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CatalogChoices, CourseLocation, RelatedLearning } from "../components/catalog-choices";
import { catalogChoices, courseDecision, groupedCourseSlugs } from "../lib/learning/course-organization";
import { resourceTeaching } from "../lib/learning/teaching";
import decisions from "../lib/learning/dsd-review.json";
import paths from "../lib/learning/dsd-pathways.json";
import shortcuts from "../lib/learning/practice-shortcuts.json";

const html = renderToStaticMarkup;
describe("Shared staff catalog", () => {
  it("assigns each source once and resolves every destination without a chain of archived courses", () => {
    expect(groupedCourseSlugs).toHaveLength(416);
    expect(new Set(groupedCourseSlugs).size).toBe(groupedCourseSlugs.length);
    for (const slug of groupedCourseSlugs) {
      expect(resourceTeaching({slug,kind:"course"})?.meaning,slug).toBeTruthy();
      expect(resourceTeaching({slug,kind:"course"})).not.toEqual(resourceTeaching({slug:"profile",kind:"community_brief"}));
    }
    for(const row of decisions) {
      if (!row.target) {
        expect(row.action).toBe("Read only");
        continue;
      }
      expect(courseDecision(row.target),row.slug).toBeUndefined();
      expect(resourceTeaching({slug:row.target,kind:"course"}),row.target).toBeTruthy();
      const link = html(createElement(CourseLocation,{slug:row.slug}));
      expect(link).toContain("/r/"+row.target);
      if (row.action !== "Archive") {
        const parent = html(createElement(RelatedLearning,{slug:row.target}));
        expect(parent).toContain('id="related-learning"');
        expect(parent.split('href="/r/'+row.slug+'"')).toHaveLength(2);
      }
    }
  });
  it("keeps paths and readings available and changes only the appropriate role labels", () => {
    for (const unit of ["dsd","dhs"] as const) {
      const choices = catalogChoices("",unit);
      const rendered = html(createElement(CatalogChoices,{choices,searching:false}));
      expect(choices.readings).toHaveLength(57);
      expect(choices.modules).toHaveLength(0);
      expect([...choices.groups.values()].flat().map(x=>x.href).sort()).toEqual(paths.map(x=>x.href).sort());
      expect(rendered.includes("DSD Leadership Team")).toBe(unit==="dsd");
      expect(rendered.includes("Managers and directors")).toBe(unit==="dhs");
      expect(rendered).toContain("dsd-03-self-direction-independent-living");
      expect(rendered).toContain("style-courses");
    }
  });
  it("finds each practice option directly, with an example, advice and an outcome", () => {
    for(const item of shortcuts) {
      const entry = courseDecision(item.slug)!;
      const guide = resourceTeaching({slug:item.slug,kind:"course"})!;
      expect(guide.example && guide.apply && guide.check,item.slug).toBeTruthy();
      for(const query of [entry.title, item.label,...item.aliases]){
        const found=catalogChoices(query,"dhs");
        expect([...found.modules,...found.readings].map(x=>x.slug),query).toContain(item.slug);
      }
    }
    expect(catalogChoices("???","dsd").hasResults).toBe(false);
    expect(catalogChoices("DSD Leadership Team","dhs").hasResults).toBe(false);
  });
});
