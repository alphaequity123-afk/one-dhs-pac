"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import "../public/resource-action.css";

const FORMATS = [["docx", "Word"], ["xlsx", "Excel"], ["pptx", "PowerPoint"], ["pdf", "PDF"]] as const;

/**
 * One compact control below a resource for downloading a file or copying the link.
 * The files are made from the page's published wording; nothing personal is attached or recorded.
 */
export function ResourceDownloads({ slug, title, noun = "course", download, share }: {
  slug: string; title: string; noun?: string;
  /** Download address without the format, when the page is not a /r/ page (for example a training version). */
  download?: string;
  /** Page path to share instead of /r/<slug>. */
  share?: string;
}) {
  const base = download ?? `/api/downloads/r/${encodeURIComponent(slug)}`;
  const [message, setMessage] = useState("");
  const link = () => new URL(share ?? `/r/${slug}`, window.location.origin).toString();
  const copy = async () => {
    try { await navigator.clipboard.writeText(link()); setMessage(`Link copied. It opens this ${noun}.`); }
    catch { setMessage(link()); }
  };
  const id = useId();
  const control = useRef<HTMLButtonElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  useLayoutEffect(() => {
    if (!opened) return;
    const position = () => {
      const menu = choices.current, r = control.current?.getBoundingClientRect();
      if (!menu || !r) return;
      const x = Math.max(12, Math.min(innerWidth - menu.offsetWidth - 12, r.right - menu.offsetWidth));
      const y = r.bottom + 6 + menu.offsetHeight <= innerHeight - 12 ? r.bottom + 6 : Math.max(12,r.top - menu.offsetHeight - 6);
      menu.style.setProperty("--file-x", x + "px");
      menu.style.setProperty("--file-y", y + "px");
    };
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [opened,message]);

  if (noun === "page") return null;
  return <div className="downloads pac-file-actions no-print">
    <button type="button" ref={control} className="pac-file-trigger" title="Share" aria-label={"Share " + title} popoverTarget={id}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 9l-8-6v4C6 7 3 11 3 19c2.6-4.2 5.5-6 10-6v4z"/>
      </svg>
    </button>
    <div id={id} ref={choices} className="pac-file-menu" role="group" aria-label={"File options for " + title} popover="auto"
      onToggle={event => { setOpened(event.currentTarget.matches(":popover-open")); setMessage(""); }}>
      {FORMATS.map(([format,label]) => <a key={format} href={base + (base.includes("?") ? "&" : "?") + "format=" + format}
        download aria-label={"Download " + title + " as " + label} onClick={() => choices.current?.hidePopover()}>
        {label}<small aria-hidden="true">{"." + format}</small>
      </a>)}
      <button type="button" className="pac-file-copy" onClick={() => void copy()}>Copy link</button>
      <span role="status">{message}</span>
    </div>
  </div>;
}
