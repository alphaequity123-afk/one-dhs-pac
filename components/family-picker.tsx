"use client";
import { CookieSelect } from "./cookie-select";

type Family = { id: string; title: string };

/** The reader's job family. It orders resources and provides tentative context for Ask; nothing is hidden. */
export function FamilyPicker({ families, current, cookie }: { families: Family[]; current: string | null; cookie: string }) {
  return <CookieSelect id="job-family" label="Your work" empty="All staff" options={families} current={current} cookie={cookie} />;
}

/** Where in DHS the reader works: their administration, office or division. */
export function AreaPicker({ areas, current, cookie }: { areas: Family[]; current: string | null; cookie: string }) {
  return <CookieSelect id="work-area" label="Where you work" empty="Across DHS" options={areas} current={current} cookie={cookie} />;
}
