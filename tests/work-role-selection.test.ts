import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
import { CookieSelect } from "../components/cookie-select";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("window", { location: { href: "http://localhost/work?family=supervisors&extra=keep#job-family" } });
  vi.stubGlobal("document", { cookie: "" });
});
afterEach(() => vi.unstubAllGlobals());
function change(value: string, queryKey?: string) {
  const tree = CookieSelect({ id: "test", label: "Role", empty: "All staff", options: [], current: "supervisors", cookie: "job-family", help: "Help", queryKey });
  const select = (tree.props.children as ReactElement<{ onChange?: (event: { target: { value: string } }) => void }>[]).find(child => child.type === "select");
  select!.props.onChange!({ target: { value } });
}
describe("Your work selection", () => {
  it("replaces the URL role as well as remembering the new choice", () => {
    change("policy-program", "family");
    expect(document.cookie).toContain("job-family=policy-program;");
    expect(router.replace).toHaveBeenCalledWith("/work?family=policy-program&extra=keep#job-family", { scroll: false });
    expect(router.refresh).toHaveBeenCalled();
  });
  it("clears both the URL override and cookie for All staff", () => {
    change("", "family");
    expect(document.cookie).toContain("max-age=0");
    expect(router.replace).toHaveBeenCalledWith("/work?extra=keep#job-family", { scroll: false });
  });
  it("refreshes area selection without changing the role URL", () => {
    change("dsd");
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
