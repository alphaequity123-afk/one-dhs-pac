"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Hover descriptions (owner, 2026-11-29): a card or list link keeps only its name on the page,
 * and its short description appears when someone hovers over it or reaches it with the keyboard.
 * On a phone, the first tap shows the description and a second tap opens the page.
 * Screen readers still hear the description, because it stays in the page, only visually hidden.
 */
const SKIP = ".pac-band, .pac-more, footer, form, [data-no-hints], .dsd-home, [role='dialog'], [contenteditable]";
const TITLE = ":scope > :is(strong, h2, h3, h4, b)";

const words = (el: Element) => (el.textContent || "").replace(/\s+/g, " ").trim();
const clip = (s: string) => (s.length > 240 ? s.slice(0, 236).replace(/\s+\S*$/, "") + "…" : s);

function mark(link: HTMLAnchorElement, kind: "own" | "card", parts: Element[]) {
  const text = parts.map(words).filter(Boolean).join(" ");
  if (text.length < 12 || text === words(link)) return;
  link.dataset.hint = clip(text);
  link.dataset.hintKind = kind;
}

function scan() {
  if (document.querySelector("[class*='rise-']")) return;
  const main = document.querySelector("main");
  if (!main) return;
  // A link that carries its own description: <a><strong>Name</strong><span>Description</span></a>
  main.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(a => {
    if (a.dataset.hintKind === "set" || a.closest(SKIP) || !a.querySelector(TITLE)) return;
    const parts = [...a.children].filter(c => /^(SPAN|P|SMALL)$/.test(c.tagName) && !c.matches(".discovery-kind"));
    if (parts.length) mark(a, "own", parts);
  });
  // A card or list item: a name link followed by plain description paragraphs.
  main.querySelectorAll<HTMLElement>("li, article").forEach(card => {
    if (card.closest(SKIP)) return;
    const link = card.querySelector<HTMLAnchorElement>(":scope > :is(h2, h3, h4, strong) > a[href], :scope > a[href]:first-child");
    if (!link || link.dataset.hintKind === "own" || link.dataset.hintKind === "set") return;
    const parts = [...card.children].filter(c => c.tagName === "P" && !c.querySelector("a, button, input, select, textarea"));
    if (parts.length) mark(link, "card", parts);
  });
}

export function LinkHints() {
  const path = usePathname();

  useEffect(() => {
    let timer = 0;
    const rescan = () => { window.clearTimeout(timer); timer = window.setTimeout(scan, 120); };
    // Let the page's links hydrate before adding their descriptions to the DOM.
    rescan();
    const observer = new MutationObserver(rescan);
    const main = document.querySelector("main");
    if (main) observer.observe(main, { childList: true, subtree: true });
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [path]);

  useEffect(() => {
    const tip = document.createElement("div");
    tip.id = "link-hint";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.append(tip);
    let current: HTMLAnchorElement | null = null;
    let armed: HTMLAnchorElement | null = null;
    let touch = false;
    let delay = 0;

    const place = (a: HTMLAnchorElement) => {
      const r = a.getBoundingClientRect();
      const w = tip.offsetWidth, h = tip.offsetHeight;
      const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      const below = r.bottom + 10;
      const top = below + h > window.innerHeight - 8 && r.top - h - 10 > 8 ? r.top - h - 10 : below;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };
    const show = (a: HTMLAnchorElement, tap = false) => {
      current = a;
      tip.replaceChildren(document.createTextNode(a.dataset.hint || ""));
      if (tap) { const cue = document.createElement("span"); cue.className = "hint-tap"; cue.textContent = "Tap again to open"; tip.append(cue); }
      tip.hidden = false;
      place(a);
    };
    const hide = () => { window.clearTimeout(delay); tip.hidden = true; current = null; armed = null; };
    const hinted = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLAnchorElement>("main a[data-hint]") : null);

    const onDown = (e: PointerEvent) => { touch = e.pointerType !== "mouse"; };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const a = hinted(e.target);
      if (!a || a === current) return;
      window.clearTimeout(delay);
      delay = window.setTimeout(() => show(a), 180);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const a = hinted(e.target);
      if (a && !(e.relatedTarget instanceof Node && a.contains(e.relatedTarget))) hide();
    };
    const onFocus = (e: FocusEvent) => { const a = hinted(e.target); if (a && !touch) show(a); };
    const onBlur = (e: FocusEvent) => { if (hinted(e.target) && !armed) hide(); };
    const onClick = (e: MouseEvent) => {
      const a = hinted(e.target);
      if (!touch) return;
      if (!a) { hide(); return; }
      if (armed === a) { hide(); return; }
      e.preventDefault();
      armed = a;
      show(a, true);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    const onScroll = () => { if (current && !armed) hide(); else if (current) place(current); };

    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", hide);
      tip.remove();
    };
  }, []);

  useEffect(() => { document.getElementById("link-hint")?.setAttribute("hidden", ""); }, [path]);
  return null;
}
