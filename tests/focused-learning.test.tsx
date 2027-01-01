import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { groupForBrowsing, learningGroups, matchingPractices, practices, groupMatches } from "../lib/learning/focus";
import { groupedCourseSlugs } from "../lib/learning/course-organization";
import { CourseResults, PracticeChoices, QuickPractice } from "../components/focused-learning";

function make(slug:string) {
  return { slug, title:slug, summary:"A description", tier:null, audience:[], outcome_area_id:null, written_for:false };
}
describe("Learning by purpose",()=>{
  const slugs=learningGroups.flatMap(group=>group.slugs);
  it("uses each original course once and keeps distinct job aids separate",()=>{
    const all = [...slugs,...practices.map(item=>item.slug),...groupedCourseSlugs];
    expect(new Set(all).size).toBe(all.length);
    const grouped=groupForBrowsing([...slugs,"unrelated"].map(make));
    expect(grouped.groups).toBe(learningGroups.length);
    expect(grouped.rows.length).toBe(learningGroups.length+1);
    const rendered=renderToStaticMarkup(<CourseResults courses={grouped.rows} searching={false}/>);
    for(const slug of [...slugs,"unrelated"])expect(rendered.split('href="/r/'+slug+'"')).toHaveLength(2);
  });
  it("shows a remaining course when another member is unavailable",()=>{
    const only=make(learningGroups[0].slugs[0]);
    expect(groupForBrowsing([only])).toEqual({rows:[only],groups:0});
    expect(groupMatches("cultural navigation")).toEqual(learningGroups[0].slugs);
    expect(groupMatches("???")).toEqual([]);
  });
  it("finds each reflection and job aid by title and exposes the next step",()=>{
    expect(matchingPractices("equity and ordinary work")[0].slug).toBe("anti-racism-resource");
    expect(matchingPractices("???")).toHaveLength(0);
    for(const item of practices) {
      const choices=renderToStaticMarkup(<PracticeChoices query={item.title}/>);
      expect(choices).toContain('/r/'+item.slug);
      const practice=renderToStaticMarkup(<QuickPractice item={item}/>);
      expect(practice).toContain('href="'+item.href+'"');
      expect(practice).toContain(item.question);
      expect(practice).toContain(item.check);
    }
  });
});
