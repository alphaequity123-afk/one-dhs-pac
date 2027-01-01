import { createElement } from "react";
import { readFileSync } from "node:fs";
import welcome from "../data/agency-welcome.json";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TeachingNote } from "../components/teaching-note";
import { teamExamples } from "../lib/learning/team-examples";
import { PRACTICE_TOGETHER_SHEETS } from "../lib/workplace/practice-together";
import { trainings } from "../lib/trainings/catalog";
import { practiceSubjects, trainingSubjects, resourceTeaching, subjectFor, teachingFor } from "../lib/learning/teaching";
import { guides } from "../lib/dsd-practice/guides";
import { pageSubjects } from "../lib/learning/page-subjects";
import { clasOutcomeQuestions, clasMeanings, interculturalMeanings, equityMeanings } from "../lib/learning/lesson-meanings";
import { developmentMeanings, leadershipMeaning } from "../lib/learning/leadership-meanings";
import { courses } from "../lib/leadership/collection";
import { deepCourses } from "../lib/leadership/deep";
import { MODULES } from "../lib/leadership/development/modules";
import { application } from "../lib/essentials/application";
import { TOOLS } from "../lib/analysis-toolkit/tools";
import { FIELD_GUIDES } from "../lib/analysis-toolkit/field-guides";
import { toolReport, emptyToolkit } from "../lib/analysis-toolkit/workspace";
import examples from "../data/discovery/applied-examples.json";
import overrides from "../data/discovery/subject-overrides.json";
import index from "../data/discovery/subject-index.json";
import topics from "../data/discovery/topics.json";
import clas from "../data/clas-curriculum/curriculum.json";
import intercultural from "../data/intercultural-curriculum/curriculum.json";
import equity from "../data/equity-toolkit/everyday-decisions.json";

describe("Definition, example, application and outcome", () => {
  it("opens the agency introduction without the division welcome or a branded title suffix", async () => {
    vi.stubEnv("PAC_UNIT","dhs");
    try {
      const {default: Page, metadata}=await import("../app/program-introduction/page");
      const html = renderToStaticMarkup(createElement(Page));
      expect(metadata.title).toEqual({absolute:"What Brings Us Here"});
      expect(html).toMatch(/<h1[^>]*>What Brings Us Here<\/h1>/);
      expect(html).not.toContain("dsd-orientation/0.mp3");
      expect(html).toContain('id="watch"');
      const cut = html.match(/src="\/agency-welcome\/what-brings-us-here\.mp4(\?cut=\d+)"/)?.[1];
      expect(cut).toBeTruthy();
      expect(html).toContain('src="/agency-welcome/what-brings-us-here.vtt' + cut + '"');
      expect(html).toContain('class="welcome-controls"');
      expect(html).toContain('class="welcome-captions"');
      expect(html).toContain('Read the transcript');
      expect(html).toContain('Six equity goals');
      for (let n=1; n<=6; n++) expect(html).toContain('href="#equity-goal-' + n + '"');
      expect(html).toContain("program-introduction-short.mp3");
      expect(html).not.toContain("1 minutes");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("matches the welcome transcript and keeps captions ordered through the closing music", () => {
    const blocks = readFileSync("public/agency-welcome/what-brings-us-here.vtt", "utf8").trim().split(/\r?\n\r?\n/);
    expect(blocks.shift()).toBe("WEBVTT");
    let end = 0;
    const spoken = [];
    for (const block of blocks) {
      const [times, ...lines] = block.split(/\r?\n/);
      const [from, to] = times.split(" --> ").map(t => t.split(":").reduce((seconds,n) => seconds*60 + Number(n),0));
      expect(from).toBeGreaterThanOrEqual(end);
      expect(to).toBeGreaterThan(from);
      end = to;
      if (!lines[0].startsWith("[")) spoken.push(lines.join(" "));
    }
    expect(end).toBeCloseTo(welcome.seconds,2);
    expect(spoken.join(" ")).toBe(welcome.paragraphs.join(" "));
  });
  it("resolves every authored assignment and every topic, including topics with no terms", () => {
    const keys = [...Object.values(index), ...Object.values(overrides), ...Object.values(pageSubjects),
      ...topics.map(t=>t.id), ...guides.map(g=>practiceSubjects[g.id])];
    expect([...new Set(keys)].filter(key=>!teachingFor(key))).toEqual([]);
    for (const guide of Object.values(examples)) {
      for (const text of [guide.meaning, guide.example, guide.apply, guide.check]) expect(text.trim().length).toBeGreaterThan(12);
    }
    expect(teachingFor("toString")).toBeUndefined();
    expect(resourceTeaching({kind:"unknown",slug:"__proto__"})).toBeUndefined();
  });
  it("preserves the same course context on a lesson deep link while allowing a more specific assignment", () => {
    const parent = "dc-l66-accessible-procurement-of-technology-and-service";
    expect(subjectFor({kind:"lesson",slug:"a-new-lesson",parent_slug:parent})).toBe("accessible-purchasing");
    expect(subjectFor({kind:"course",slug:"dsd-03-self-direction-independent-living",parent_slug:parent})).toBe("self-direction");
    const sample = resourceTeaching({kind:"course",slug:parent})!;
    expect(sample.example).toMatch(/disability-owned/i);
    expect(sample.example).toMatch(/screen reader/i);
    expect(subjectFor({kind:"tool",slug:"test",topic_id:"intersectionality"})).toBe("intersectionality");
  });
  it("keeps examples in order, with a single native disclosure, even for compact source pages", () => {
    const guide=teachingFor("self-direction")!;
    for(const compact of [false,true]){
      const html=renderToStaticMarkup(createElement(TeachingNote,{guide,compact}));
      expect(html.match(/<summary/g)).toHaveLength(1);
      expect(html.indexOf(guide.meaning)).toBeGreaterThan(0);
      expect(html.indexOf(guide.meaning)).toBeLessThan(html.indexOf(guide.example));
      expect(html.indexOf(guide.example)).toBeLessThan(html.indexOf(guide.apply));
      expect(html.indexOf(guide.apply)).toBeLessThan(html.indexOf(guide.check));
      expect(html.includes("<input")).toBe(false);
    }
    expect(renderToStaticMarkup(createElement(TeachingNote,{guide,expanded:true}))).toContain("<details open");
  });
  it("covers every team sheet, training and CLAS job aid",()=>{
    for (const sheet of PRACTICE_TOGETHER_SHEETS) expect(teamExamples[sheet.slug]?.check,sheet.slug).toBeTruthy();
    for (const training of trainings()) expect(teachingFor(trainingSubjects[training.id])?.meaning,training.id).toBeTruthy();
    for (const m of clas.modules) {
      expect(m.example.situation).toBeTruthy();
      expect(m.example.response).toBeTruthy();
      expect(clasOutcomeQuestions[m.id]).toBeTruthy();
    }
  });
  it("defines the approved curriculum and leadership lessons without changing recorded scripts", () => {
    for(const [list, meanings] of [[clas.modules,clasMeanings], [intercultural.modules,interculturalMeanings], [equity.modules,equityMeanings], [MODULES,developmentMeanings]] as const) {
      for (const m of list) expect(meanings[m.id],m.id).toBeTruthy();
    }
    for(const c of [...courses,...deepCourses]) expect(leadershipMeaning(c.id),c.id).toBeTruthy();
  });
  it("keeps each analysis tool’s worked example, instructions, outcome and source together in the report", () => {
    for (const tool of TOOLS) {
      const guide = FIELD_GUIDES[tool.id];
      const report = toolReport(tool,emptyToolkit());
      const content = [tool.purpose,guide.example,...guide.steps,guide.check,guide.source.url];
      let last = -1;
      for(const item of content){const at=report.indexOf(item);expect(at,tool.id+" "+item).toBeGreaterThan(last);last=at;}
    }
  });
  it("keeps the application example appropriate to the staff member’s audience across all three entry points", () => {
    for(const division of [true,false]) for(const step of ["learn","practice","work"] as const){
      const html=application(step,division,x=>x,x=>x);
      expect(html).toContain(division?"Person-centered support starts":"Access means being able to complete a task");
      expect(html).toContain(division?"garden":"phone");
      if(!division) expect(html).not.toMatch(/plant with neighbors|Friday support|garden coordinator/);
      if(step!=="learn") expect(html.match(/Check the effect/g)).toHaveLength(4);
    }
  });
});
