import { describe, expect, it } from "vitest";
import { communityResourceSlug } from "../lib/communities/brief-address";

describe("community resource addresses", () => {
  it.each(["afghan", "eritrean", "sudanese-south-sudanese", "tibetan"])(
    "uses the published profile for %s",
    id => expect(communityResourceSlug(id)).toBe(`cq-${id}-minnesota`),
  );

  it("keeps existing community brief addresses", () => {
    expect(communityResourceSlug("somali")).toBe("community-somali");
  });
});
