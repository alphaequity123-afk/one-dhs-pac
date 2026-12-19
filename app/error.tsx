"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** Keep unexpected failures navigable without exposing server error details. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <div className="shell reading">
    <h1 ref={heading} tabIndex={-1}>This page didn’t open</h1>
    <p>Try again in a moment. If you still need help, tell Help and Support which page you were opening. Please leave out private staff information and confidential case details.</p>
    <p><button className="button" type="button" onClick={retry}>Try again</button></p>
    <p><Link href="/">Return to home</Link> · <a href="/support">Help and Support</a></p>
  </div>;
}
