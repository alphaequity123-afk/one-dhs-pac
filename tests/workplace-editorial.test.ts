import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyWorkplaceEditorial, workplaceEditorialReview as review } from "../lib/kb/workplace-editorial";
import { consolidatedSlug } from "../lib/kb/consolidated-slugs";
const rows = () => readFileSync(new URL("../data/kb/resources.before-workplace-review.jsonl",import.meta.url),"utf8").trim().split("\n").map(line=>JSON.parse(line));
describe("reviewed Workplace editorial changes",()=>{
 it("applies the reviewed corpus once and remains idempotent",()=>{
  const source=rows();const result=applyWorkplaceEditorial(source);
  expect(applyWorkplaceEditorial(result)).toEqual(result);
  const stay=result.find(r=>r.slug==='stay-and-exit-interviews')!;
  expect(stay.body).toContain('Introduction for reading');
  expect(stay.body).not.toContain('Voluntary. Confidential. No score.');
  expect(source.find(r=>r.slug===stay.slug)!.body).toContain('Voluntary. Confidential. No score.');
 });
 it("preserves every transcript word while consolidating the source fragments",()=>{
  const result=applyWorkplaceEditorial(rows());const group=review.transcriptGroup;
  const canonical=result.find(r=>r.slug===group.canonicalSlug)!;
  expect(canonical.body).toBe(group.members.map(member=>member.body).join(' '));
  expect(canonical.body).toContain('I cannot promise more privacy than this process provides.');
  for(const member of group.members.slice(1)){
   const row=result.find(r=>r.slug===member.slug)!;
   expect(row.body).toBe(member.body);expect(row.status).toBe('archived');
   expect(consolidatedSlug(row.slug)).toBe(group.canonicalSlug);
  }
 });
 it("refuses to overwrite later source edits or a reparented transcript",()=>{
  const changed=rows();changed.find(r=>r.slug==='stay-and-exit-interviews')!.summary='A later owner revision';
  expect(()=>applyWorkplaceEditorial(changed)).toThrow('source changed');
  const reparented=rows();reparented.find(r=>r.slug===review.transcriptGroup.canonicalSlug)!.parent_slug='another-course';
  expect(()=>applyWorkplaceEditorial(reparented)).toThrow('reparented');
 });
 it("keeps full lesson prose and unrelated resources unchanged",()=>{
  const source=rows();const result=applyWorkplaceEditorial(source);
  for(const entry of review.edits.filter(e=>!('body' in e.after)))expect(result.find(r=>r.slug===entry.slug)!.body).toBe(source.find(r=>r.slug===entry.slug)!.body);
  const reviewed=new Set([...review.edits.map(e=>e.slug),...review.transcriptGroup.members.map(e=>e.slug)]);
  expect(result.filter(r=>!reviewed.has(r.slug))).toEqual(source.filter(r=>!reviewed.has(r.slug)));
 });
});
