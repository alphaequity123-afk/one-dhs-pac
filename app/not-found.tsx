import Link from "next/link";

export const metadata = { title: "Page unavailable" };

export default function NotFound() {
  return <div className="shell reading">
    <h1>This page is not available</h1>
    <p>The page may have moved or may no longer be published. You can search the Library for related resources or return to Learn to explore courses and pathways.</p>
    <p><Link className="button" href="/library">Search the Library</Link> <Link className="button secondary" href="/learn">Explore learning</Link></p>
  </div>;
}
