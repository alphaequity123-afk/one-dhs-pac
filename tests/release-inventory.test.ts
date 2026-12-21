import { describe, expect, it } from "vitest";
import { verifyMedia } from "../scripts/essentials/preserve.mjs";

/**
 * The Railway build runs scripts/essentials/runtime.mjs, which stops the release if any file in
 * scripts/essentials/original-media.json has changed. Run the same check here, so an intended change is recorded
 * in the inventory before it reaches a release branch instead of failing the deploy (2026-12-21).
 */
describe("release inventory", () => {
  it("matches every original file the build checks", () => {
    expect(() => verifyMedia(process.cwd())).not.toThrow();
  });
});
