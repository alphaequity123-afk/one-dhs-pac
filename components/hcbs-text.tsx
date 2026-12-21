import Link from "next/link";
import type { ReactNode } from "react";
import type { HcbsSource } from "@/lib/hcbs/pages";

/**
 * Renders the short text used on the HCBS pages (lib/hcbs/pages.ts): [label](href) links and **bold**, nothing else.
 * Addresses in this application open with Link; outside addresses open as ordinary links.
 */
export function HcbsText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    if (match[3]) parts.push(<strong key={at}>{match[3]}</strong>);
    else if (match[2].startsWith("/")) parts.push(<Link key={at} href={match[2]}>{match[1]}</Link>);
    else parts.push(<a key={at} href={match[2]}>{match[1]}</a>);
    last = at + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}


/** A page's sources: the published document where there is one, and the library summary where there is one. */
export function SourceList({ sources, numbered = false, className }: { sources: readonly HcbsSource[]; numbered?: boolean; className?: string }) {
  const items = sources.map(source => <li key={source.title}>
    {source.url ? <a href={source.url}>{source.title}</a> : source.title}
    {source.library ? <> · <Link href={`/r/${source.library}`}>Library summary</Link></> : null}
  </li>);
  return numbered ? <ol className={className}>{items}</ol> : <ul className={className}>{items}</ul>;
}
