"use client";
import Link from "next/link";

type Choice = { id: string; label: string; hint: string; href: string };

/** Brief, Working or Full. The choice is remembered, so the next reading opens the same way. */
export function DepthSwitch({ choices, current, cookie }: { choices: Choice[]; current: string; cookie: string }) {
  return <nav className="depth-switch" aria-label="How much to show">
    {choices.map(choice => <Link key={choice.id} href={choice.href} scroll={false} aria-current={choice.id === current ? "page" : undefined} title={choice.hint}
      onClick={() => { document.cookie = `${cookie}=${choice.id}; path=/; max-age=31536000; samesite=lax`; }}>{choice.label}</Link>)}
  </nav>;
}
