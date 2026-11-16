"use client";
import { useState } from "react";
import Link from "next/link";
import { matchingFamilies, learningHref } from "@/lib/learning/paths";

export function LearningRoleFinder() {
  const [query, setQuery] = useState("");
  const families = matchingFamilies(query);
  return <section id="roles" aria-labelledby="roles-title">
    <h2 id="roles-title">Learning connected to your role</h2>
    <p>Start with the responsibilities you hold and the experience you bring. Choose a job family to explore learning connected to its decisions, relationships and professional practice.</p>
    <label htmlFor="role-search">Find a job family by title or work</label>
    <input id="role-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try data analyst, policy analyst or supervisor" aria-describedby="role-help" />
    <p className="meta" id="role-help">Job titles vary. These groups organize related responsibilities and suggest relevant learning; they do not define your official classification.</p>
    <p className="meta" role="status">{families.length} job {families.length === 1 ? "family" : "families"}{query ? " matching your search" : ""}</p>
    {families.length ? <ul className="cards learning-cards">{families.map(f => <li className="card" key={f.id}>
      <h3><Link href={learningHref({ family: f.id })}>{f.title}</Link></h3><p>{f.typical_roles.replace(/ (MAPE.*|MMA\.|AFSCME\.|Managerial Plan\.|Unclassified\.)$/, "")}</p>
    </li>)}</ul> : <p>No matching family. Try the kind of work you do, or <button className="tool" onClick={() => setQuery("")}>Show all job families</button>.</p>}
  </section>;
}
