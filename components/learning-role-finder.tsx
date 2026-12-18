"use client";
import { thumbnail } from "@/lib/learning/thumbnail";

import { useRef, useState } from "react";
import Link from "next/link";
import { matchingFamilies, learningHref } from "@/lib/learning/paths";

export function LearningRoleFinder() {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const families = matchingFamilies(query);
  return <section id="roles" aria-labelledby="roles-title">
    <h2 id="roles-title">Explore learning by role</h2>

    <label htmlFor="role-search">What’s your job title or the kind of work you do?</label>
    <input ref={search} id="role-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try data analyst, policy analyst or supervisor" aria-describedby="role-help" />
    <p className="meta" id="role-help">Choose the group that comes closest to your work. Your official title may be different.</p>
    <p className="meta" role="status">{families.length} job {families.length === 1 ? "family" : "families"}{query ? " matching your search" : ""}</p>
    {families.length ? <ul className="learn-role-list study-roles">{families.map(f => <li className="learn-role-item" key={f.id}>
      <img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(f.id)} />
      <h3><Link href={learningHref({ family: f.id })}>{f.title}</Link></h3><p>{f.typical_roles.replace(/ (MAPE.*|MMA\.|AFSCME\.|Managerial Plan\.|Unclassified\.)$/, "")}</p>
    </li>)}</ul> : <p>Try a broader term like “policy” or “research,” or <button className="tool" onClick={() => { setQuery(""); search.current?.focus(); }}>see all job families</button>.</p>}
  </section>;
}
