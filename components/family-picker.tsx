"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkLens } from "./work-lens";
import { CookieSelect } from "./cookie-select";

type Family = { id: string; title: string };

/** The reader's job family. It orders resources and provides tentative context for Ask; nothing is hidden. */
export function FamilyPicker({ families, current, explicit }: { families: Family[]; current: string | null; explicit: boolean }) {
  const { ready, lens, change } = useWorkLens();
  const router = useRouter();
  useEffect(() => {
    if (ready && !explicit && (current ?? "") !== lens.family) router.replace("/work?family=" + encodeURIComponent(lens.family), { scroll: false });
  }, [ready, explicit, current, lens.family, router]);
  return <div className="family-picker"><label htmlFor="job-family">Your role or responsibilities</label>
    <select id="job-family" value={current ?? ""} onChange={e => {
      change({ ...lens, family: e.target.value }); router.replace("/work?family=" + encodeURIComponent(e.target.value), { scroll: false });
    }}><option value="">All staff</option>{families.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}</select>
    {ready && explicit && (current ?? "") !== lens.family && <button type="button" onClick={() => change({ ...lens, family: current ?? "" })}>Use this role in Ask</button>}
  </div>;
}

/** Where in DHS the reader works: their administration, office or division. */
export function AreaPicker({ areas, current, cookie }: { areas: Family[]; current: string | null; cookie: string }) {
  return <CookieSelect id="work-area" label="Your area of work" empty="Across DHS" options={areas} current={current} cookie={cookie} help="Choose an area to show a link to its resources. This does not filter the recommendations below." />;
}
