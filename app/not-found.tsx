import Link from "next/link";

export const metadata = { title: "Page unavailable" };

export default function NotFound() {
  // data-not-found keeps "Ask about this page" off a page that does not exist (components/page-ask.tsx). Since
  // 2026-12-21 every address neither application knows ends here, not on the original application's not-found page.
  return <div className="shell reading" data-not-found>
    <h1>This page is not available</h1>
    <p>The page may have moved or may no longer be published. You can search the Library for related resources or return to Learn to explore courses and pathways.</p>
    <p><Link className="button" href="/library">Search the Library</Link> <Link className="button secondary" href="/learn">Explore learning</Link></p>
  </div>;
}
