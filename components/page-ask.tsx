"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AskForm } from "./ask-form";
import { clearPreviousScreen } from "@/lib/ask/screen-context";

/** Pages that are Ask itself, or editing screens, have no Ask about the page. */
// Owner, 2026-12-02: the welcome page carries the slide, Open and the code, and nothing else.
// Your journal and Your name and privacy are personal: Ask never reads them as page context.
const WITHOUT_PAGE_ASK = /^\/(ask|culture-navigator|embedded-tools|journal|personal-settings|manage|login|owner)(\/|$)|^\/welcome\/?$/;

/**
 * Ask on every page (owner, 2026-12-01): the person can question the page they are reading, in place. Each question
 * is sent with that page's own text, and Ask also searches the whole library and the web at the same time.
 * A page that already has an Ask of its own keeps just that one.
 */
export function PageAsk() {
  const path = usePathname() ?? "/";
  const own = useRef<HTMLElement>(null);
  const [another, setAnother] = useState(false);
  useEffect(() => {
    clearPreviousScreen();
    const main = own.current?.closest("main");
    const panels = Array.from(main?.querySelectorAll("[data-ask-panel]") ?? []).filter(panel => !own.current?.contains(panel));
    // A "page not found" page has nothing to ask about (app/not-found.tsx marks itself).
    setAnother(panels.length > 0 || Boolean(main?.querySelector("[data-not-found]")));
  }, [path]);
  if (path === "/" || WITHOUT_PAGE_ASK.test(path) || another) return null;
  return <section ref={own} id="page-ask" className="shell page-ask" data-ask-panel aria-labelledby="page-ask-title">
    <h2 id="page-ask-title">Ask about this page</h2>
    <AskForm key={path} compact />
  </section>;
}
