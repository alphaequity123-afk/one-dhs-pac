"use client";
import { useRouter } from "next/navigation";

type Family = { id: string; title: string };

/** The reader's job family. It only changes the order of what the app shows first; nothing is hidden. */
export function FamilyPicker({ families, current, cookie }: { families: Family[]; current: string | null; cookie: string }) {
  const router = useRouter();
  return <div className="family-picker">
    <label htmlFor="job-family">Your work</label>
    <select id="job-family" value={current ?? ""} onChange={event => {
      const value = event.target.value;
      document.cookie = value ? `${cookie}=${value}; path=/; max-age=31536000; samesite=lax` : `${cookie}=; path=/; max-age=0; samesite=lax`;
      router.refresh();
    }}>
      <option value="">All staff</option>
      {families.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
    </select>
  </div>;
}
