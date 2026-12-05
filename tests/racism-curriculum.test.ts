import {describe,it,expect} from "vitest";
import {LESSONS,PEOPLE,CASE_LENSES,lessonById,lessonForTopic,lessonContext,topicFor} from "../lib/racism/lessons";
import {developmentContext} from "../lib/leadership/development/graph";
import {developmentResourceHref,developmentResources} from "../lib/kb/development-resources";
describe("One DSD racism and anti-racism collection",()=>{
 it("has a complete, connected sequence with distinct cases and usable practice",()=>{expect(LESSONS).toHaveLength(12);expect(new Set(LESSONS.map(x=>x.id)).size).toBe(12);expect(new Set(LESSONS.map(x=>x.character))).toEqual(new Set(PEOPLE));for(const m of LESSONS){expect(m.teaching.length).toBeGreaterThanOrEqual(2);expect(m.options).toHaveLength(3);expect(CASE_LENSES[m.id]).toHaveLength(5);expect(m.fields.length).toBeGreaterThanOrEqual(4);expect(m.followup).toBeTruthy();expect(m.advanced).toBeTruthy();expect(lessonById(m.id)).toBe(m)}});
 it("carries the particular lesson and its case into Ask without accepting arbitrary topics",()=>{for(const m of LESSONS){const topic=topicFor(m.id);expect(lessonForTopic(topic)).toBe(m);const context=developmentContext('How should I proceed?',undefined,topic);expect(context).toContain(m.title);expect(context).toContain(m.case);expect(lessonContext(m)).toContain(m.followup)}expect(lessonForTopic('racism-dsd:unknown')).toBeUndefined()});
 it("registers all lessons for search and maps each to the correct page",()=>{const resources=developmentResources();for(const m of LESSONS){const slug=`dsd-racism-${m.id}`;expect(resources.find(r=>r.slug===slug)?.body).toContain(m.case);expect(developmentResourceHref(slug)).toBe(`/learn/racism-and-antiracism/${m.id}`)}});
});
