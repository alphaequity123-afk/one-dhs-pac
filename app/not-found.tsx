import Link from "next/link";

export const metadata = { title: "Page unavailable" };

export default function NotFound() {
  return <div className="shell reading" data-unavailable>
    <h1>This page is not available</h1>
    <p>The page may have moved or may no longer be published. Try the Library for a related resource or explore courses in Learn.</p>
    <p><Link className="button" href="/library">Search the Library</Link> <Link className="button secondary" href="/learn">Explore learning</Link></p>
  </div>;
}
