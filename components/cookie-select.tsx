"use client";
import { useRouter } from "next/navigation";

type Option = { id: string; title: string };

/** A remembered choice (job family, where you work). It only changes what the app shows first; nothing is hidden. */
export function CookieSelect({ id, label, empty, options, current, cookie, help, queryKey }: { id: string; label: string; empty: string; options: Option[]; current: string | null; cookie: string; help: string; queryKey?: string }) {
  const router = useRouter();
  return <div className="family-picker">
    <label htmlFor={id}>{label}</label>
    <select id={id} aria-describedby={`${id}-help`} value={current ?? ""} onChange={event => {
      const value = event.target.value;
      // Also keep the choice in __session, the one cookie the friendly .web.app address passes on.
      const session = document.cookie.split("; ").find(part => part.startsWith("__session="))?.slice("__session=".length) ?? "";
      const kept = new URLSearchParams(decodeURIComponent(session));
      if (value) kept.set(cookie, value); else kept.delete(cookie);
      document.cookie = `__session=${encodeURIComponent(kept.toString())}; path=/; max-age=31536000; samesite=lax`;
      document.cookie = value ? `${cookie}=${value}; path=/; max-age=31536000; samesite=lax` : `${cookie}=; path=/; max-age=0; samesite=lax`;
      if (queryKey) {
        const url = new URL(window.location.href);
        if (value) url.searchParams.set(queryKey, value);
        else url.searchParams.delete(queryKey);
        router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
      }
      router.refresh();
    }}>
      <option value="">{empty}</option>
      {options.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}
    </select>
    <span className="meta" id={`${id}-help`}>{help}</span>
  </div>;
}
