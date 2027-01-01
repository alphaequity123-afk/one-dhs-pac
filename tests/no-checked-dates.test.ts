import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Owner rule in AGENTS.md: neither application states when its sources were last checked.
it("does not tell readers when the DHS updates were checked", () => {
  const page = readFileSync("app/dhs-updates/page.tsx", "utf8");
  expect(page).not.toMatch(/checked on|CHECKED_ON/i);
});
