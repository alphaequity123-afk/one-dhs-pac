import { describe, expect, it } from "vitest";
import { GET } from "../app/trainings/[id]/transcript/route";
import { TRAININGS } from "../lib/trainings/catalog.generated";
import { transcript } from "../lib/trainings/media";

const t = TRAININGS[0];
const get = (query: string) => GET(new Request(`http://test.local/trainings/${t.id}/transcript${query}`), { params: Promise.resolve({ id: t.id }) });

describe("training transcript download", () => {
  it("names the file after the version it serves", async () => {
    const version = t.simulations.find(s => s.version !== "all-staff")!.version;
    const response = await get(`?version=${version}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(`inline; filename="${t.id}-${version}-transcript.txt"`);
    expect(await response.text()).toBe(transcript(t, version));
  });
  it("serves the all-staff transcript for an unknown or unsafe version instead of failing", async () => {
    for (const version of ["unknown", "%E2%82%AC", "a%0Ab", "a%22b"]) {
      const response = await get(`?version=${version}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-disposition")).toBe(`inline; filename="${t.id}-all-staff-transcript.txt"`);
    }
  });
  it("answers an unknown training with not found", async () => {
    const response = await GET(new Request("http://test.local/trainings/none/transcript"), { params: Promise.resolve({ id: "none" }) });
    expect(response.status).toBe(404);
  });
});
