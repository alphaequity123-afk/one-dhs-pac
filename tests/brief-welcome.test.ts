import {readFileSync, existsSync} from "node:fs";
import {describe, expect, it} from "vitest";

const json = (name: string) => JSON.parse(readFileSync("data/" + name + ".json","utf8"));
const list: string[] = json("blocks/ref-community-briefs").items.map((entry: {id:string}) => entry.id.replace(/^community-/, ""));
const introductions = json("brief-introductions");
const goals: string[] = json("equity-toolkit/equity-goals").goals.map((g: {id:string})=>g.id);
const exceptions = new Set(["american","minnesota"]);

describe("Minnesota Communities introductions", () => {
  it("accounts for every brief and the two exceptions", () => {
    expect(list).toHaveLength(32);
    expect(Object.keys(introductions).sort()).toEqual([...list].sort());
    expect(goals).toHaveLength(6);
    const examples = new Set<string>();
    for (const id of list) {
      const intro = introductions[id];
      expect(intro.transcript.join(" ")).toMatch(/pull up a chair/i);
      if (exceptions.has(id)) expect(intro.actions).toBeNull();
      else {
        expect(Object.keys(intro.actions)).toEqual(goals);
        for (const goal of goals) examples.add(intro.actions[goal]);
      }
    }
    expect(examples.size).toBe((list.length-exceptions.size)*goals.length);
  });
  it("links each published recording only with the narration it was made for", () => {
    const tracks = new Set<string>();
    for (const id of list) {
      const {recording,transcript}=introductions[id];
      if (!recording) continue;
      expect(recording.transcript).toBe(transcript.join("\n\n"));
      expect(recording.file.startsWith(id+"-")).toBe(true);
      expect(tracks.has(recording.file)).toBe(false);
      tracks.add(recording.file);
      expect(existsSync("public/equity-toolkit-additions/audio/introductions/"+recording.file)).toBe(true);
    }
  });
});
