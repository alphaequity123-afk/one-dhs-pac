"use client";

import { useEffect, useId, useState } from "react";

/**
 * Finds items in a moved hub page without asking the server again: the page is drawn once, and this hides the
 * list items in `scope` that do not contain the words typed. An address with ?q= (the original search form's)
 * starts with those words.
 */
export function PageFilter({ scope, label, placeholder }: { scope: string; label: string; placeholder?: string }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q.slice(0, 120));
  }, []);
  useEffect(() => {
    const root = document.querySelector(scope);
    if (!root) return;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const items = [...root.querySelectorAll<HTMLElement>("li, article")].filter(item => !item.querySelector("li, article"));
    let count = 0;
    for (const item of items) {
      const match = !words.length || words.every(word => (item.textContent ?? "").toLowerCase().includes(word));
      if (match) { item.removeAttribute("data-filter-hidden"); count++; } else item.setAttribute("data-filter-hidden", "");
    }
    if (words.length) root.querySelectorAll("details").forEach(details => { details.open = Boolean(details.querySelector("li:not([data-filter-hidden]), article:not([data-filter-hidden])")); });
    setShown(words.length ? count : null);
  }, [query, scope]);
  return <form className="reference-filter" role="search" onSubmit={event => event.preventDefault()}>
    <label htmlFor={id}>{label}</label>
    <input id={id} type="search" value={query} placeholder={placeholder} onChange={event => setQuery(event.target.value)} />
    <p role="status" aria-live="polite" className="meta">{shown === null ? "" : shown === 1 ? "1 item matches." : `${shown} items match.`}</p>
  </form>;
}
