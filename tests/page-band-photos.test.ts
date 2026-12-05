import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner rule, December 1, 2026: a photo that shows people must match the page's subject and the group it names.
// Resource and topic pages used to take one of seven stock group photos by hashing their address, which put people of
// other backgrounds on pages about a specific community. They now show a photo chosen for the page, or none.
describe("page header photos", () => {
  const band = readFileSync("components/page-band.tsx", "utf8");
  const resource = readFileSync("app/r/[slug]/page.tsx", "utf8");
  const topic = readFileSync("app/topics/[slug]/page.tsx", "utf8");

  it("has no shared pool of stock photos to fall back on", () => {
    expect(band).not.toMatch(/bandPicture|PICTURES\s*=/);
    expect(band).toMatch(/image \? <Image/);
  });

  it("resource and topic pages show only their own photo", () => {
    expect(resource).not.toMatch(/bandPicture/);
    expect(resource).toMatch(/image=\{hero\?\.src \?\? null\}/);
    expect(topic).not.toMatch(/bandPicture/);
  });
});
