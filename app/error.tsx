"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** Keep unexpected failures navigable without exposing server error details. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <div className="shell reading">
    <h1 ref={heading} tabIndex={-1}>This page could not be loaded</h1>
    <p>Please try again. If the problem continues, use Help and Support and include the page you were trying to open. Leave out private staff information and confidential case details.</p>
    <p><button className="button" type="button" onClick={retry}>Try again</button></p>
    <p><Link href="/">Return to One DHS home</Link> · <a href="/support">Help and Support</a></p>
  </div>;
}
