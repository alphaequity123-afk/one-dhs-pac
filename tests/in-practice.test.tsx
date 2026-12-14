// @vitest-environment jsdom
import { test, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { InPractice } from "../components/in-practice";
import cases from "../components/brief-cases.json";
afterEach(cleanup);
const click=(text:string)=>fireEvent.click(screen.getByRole("button",{name:text}));
test("works without an audio or video player",()=>{
 const view=render(<InPractice subject="MnCHOICES" />);
 expect(view.container.querySelector("video,audio")).toBeNull();
 click("2 · Practice");
 click("Work through the entire assessment in order and see how far you get.");
 expect(screen.getByRole("status").textContent).toContain("What this misses");
 click("Try again");
 click("Ask Ruth what needs attention first and agree on when to finish the rest.");
 expect(screen.getByRole("status").textContent).toContain("Why this works");
 click("3 · Reflect");
 fireEvent.change(screen.getByRole("textbox"),{target:{value:"Private thought"}});
 click("4 · Act");
 fireEvent.change(screen.getAllByRole("textbox")[0],{target:{value:"Call Friday"}});
 const guide=decodeURIComponent(screen.getByRole("link").getAttribute("href")||"");
 expect(guide).toContain("Call Friday");
 expect(guide).not.toContain("Private thought");
});
for(const [slug,story] of Object.entries(cases)){
 test(slug,()=>{
 render(<InPractice subject={slug} person={story} />);
 click("Voice and storytelling");
 click("2 · Practice");
 click(story.alternative);
 expect(screen.getByRole("status").textContent).toContain(story.reason);
 click("Try again");click(story.action);
 expect(screen.getByRole("status").textContent).toContain("Why this works");
 click("3 · Act");expect(screen.getAllByRole("textbox")).toHaveLength(3);
 click("4 · Reflect");expect(screen.getAllByRole("textbox")).toHaveLength(1);
 });
}
