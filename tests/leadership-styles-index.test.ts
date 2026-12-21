import { describe, expect, it, vi } from "vitest";

const permanentRedirect = vi.fn();
vi.mock("next/navigation", () => ({ permanentRedirect }));

/** The daily Ask evaluation found /learn/leadership/styles answering 404 (2026-12-21). */
describe("the leadership styles address", () => {
  it("leads to the sixteen styles on the Leadership page", async () => {
    const { default: Page } = await import("@/app/learn/leadership/styles/page");
    Page();
    expect(permanentRedirect).toHaveBeenCalledWith("/learn/leadership?full=1#find-a-style");
  });
});
