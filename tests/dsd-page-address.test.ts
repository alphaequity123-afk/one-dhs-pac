import { describe, expect, it } from "vitest";
import { DSD_PUBLIC_ADDRESS, dsdPageAddress } from "@/lib/site-origins";

describe("links and citations to One DSD pages", () => {
  it("stay on the same site when the reader is on One DSD", () => {
    expect(dsdPageAddress("/one-dsd/amplify", true)).toBe("/one-dsd/amplify");
  });
  it("use the One DSD site's address from One DHS, never a hosting address by default", () => {
    expect(DSD_PUBLIC_ADDRESS).toBe("https://dsd.peopleaccessculture.com");
    const address = dsdPageAddress("/one-dsd/amplify", false);
    expect(address.endsWith("/one-dsd/amplify")).toBe(true);
    if (!process.env.DSD_FRONT_DOOR_ORIGIN) expect(address).not.toMatch(/railway\.app|run\.app/);
  });
});
