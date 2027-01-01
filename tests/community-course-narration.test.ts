import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import lessons from "@/data/community-lessons.json";

type Scene = [string,string] | null;
type Lesson = {id:string; duration:number; cues:{t:number;end:number;text:string;i:number}[]; scenes:Scene[]; chapters:{title:string;start:number;voice:number;end:number;paragraphs:string[]}[];decisions:[string,string,string,[string,string][],number,string][]};
const digest = (url:URL) => createHash('sha256').update(readFileSync(url)).digest('hex');

it("keeps original reading, six accessible decisions and continuous narration with each new course", () => {
  const seen = new Set<string>();
  const list=Object.entries(lessons).filter(([,item])=>item.href.startsWith("/learning/communities/"));
  expect(list).toHaveLength(25);
  for (const [id,item] of list) {
    expect(item.draft).toBe(false);
    const file = new URL("../public"+item.href,import.meta.url);
    const html = readFileSync(file,"utf8");
    const data: Lesson = JSON.parse(readFileSync(new URL("course.js", file),"utf8").replace(/^window\.story=/,"").replace(/;\s*$/,""));
    expect(data.id).toEqual(id);
    expect(data.scenes).toHaveLength(6);
    expect(data.chapters).toHaveLength(6);
    expect(data.decisions).toHaveLength(6);
    expect(data.chapters[0].voice).toBeGreaterThanOrEqual(10);
    expect(data.chapters[0].voice).toBeLessThan(12);
    expect(data.duration-data.chapters[5].end).toBeGreaterThan(4);
    expect(data.cues.every((c,i)=>c.t>=0&&c.t<=c.end&&c.end<data.duration+.1&&(!i||data.cues[i-1].t<=c.t))).toBe(true);
    const transcript=readFileSync(new URL("transcript.txt",file),"utf8");
    data.chapters.forEach((c,i)=>{
      expect(c.title).toBe(data.decisions[i][0]);
      expect(c.voice).toBeLessThan(c.end);
      expect(c.start).toBeLessThanOrEqual(c.voice);
      expect(c.paragraphs.join(' ')).toBe(data.cues.filter(c=>c.i===i&&!c.text.startsWith('[')).map(c=>c.text).join(' '));
      expect(transcript).toContain(c.paragraphs.join('\n\n'));
      expect(data.decisions[i][3]).toHaveLength(2);
    });
    for(const s of data.scenes)if(s)expect(s[1].trim().length).toBeGreaterThan(8);
    for(const asset of ['opening.jpg','story.mp3',...data.scenes.flatMap(s=>s?[s[0]]:[])]){
      const hash=digest(new URL(asset,file));
      expect(seen.has(hash),id+" "+asset).toBe(false);
      seen.add(hash);
    }
    const earlier=("extra" in item ? String(item.extra) : "");
    expect(earlier).toMatch(/^\/learning\/practice-/);
    expect(existsSync(new URL("../public"+earlier,import.meta.url))).toBe(true);
    expect(html).toContain(earlier.replace('/learning/','../../')+"#toolkit");
    expect(html).toContain("Play short practice");
    expect(html).toContain("Read along");
  }
});
