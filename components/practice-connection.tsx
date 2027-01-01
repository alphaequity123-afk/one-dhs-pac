"use client";
import { usePathname } from "next/navigation";
import { contextFor, referenceFor, seeCase } from "@/lib/olmstead/connections";

export function PracticeConnection() {
  const path = usePathname() || "";
  // A fixed case below the Library can be mistaken for a search result.
  if (path === "/library") return null;
  const match = path.startsWith("/r/") ? referenceFor(path.slice(3)) : contextFor(path);
  if (!match) return null;
  return <aside aria-label="Apply this to your work" className="shell" style={{paddingBlock:"1.5rem"}}>
    <div style={{maxWidth:"70ch", borderLeft:"3px solid #44887f",paddingLeft:"1.1rem"}}>
      <p style={{margin:"0 0 .45rem"}}>{match[1]}</p>
      <a href={seeCase(match[0])}>Explore the decision and how to measure it</a>
    </div>
  </aside>;
}
