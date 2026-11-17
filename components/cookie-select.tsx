"use client";
import { useRouter } from "next/navigation";

type Option = { id: string; title: string };

/** A remembered choice (job family, where you work). It only changes what the app shows first; nothing is hidden. */
export function CookieSelect({ id, label, empty, options, current, cookie }: { id: string; label: string; empty: string; options: Option[]; current: string | null; cookie: string }) {
  const router = useRouter();
  return <div className="family-picker">
    <label htmlFor={id}>{label}</label>
    <select id={id} aria-describedby={`${id}-help`} value={current ?? ""} onChange={event => {
      const value = event.target.value;
      document.cookie = value ? `${cookie}=${value}; path=/; max-age=31536000; samesite=lax` : `${cookie}=; path=/; max-age=0; samesite=lax`;
      router.refresh();
    }}>
      <option value="">{empty}</option>
      {options.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}
    </select>
    <span className="meta" id={`${id}-help`}>Your selection updates the resources shown on this page.</span>
  </div>;
}
