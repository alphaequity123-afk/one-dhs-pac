import type { ReactNode } from "react";
import Link from "next/link";
import "./leadership.css";

export default function LeadershipLayout({ children }: { children: ReactNode }) {
  return <div className="shell leadership-shell">{children}<aside className="card" style={{marginBlock:"2rem"}}><h2>Apply leadership in DSD</h2><p>Practise responding to an access barrier, planning disability-inclusive recruitment or supporting a colleague’s development.</p><Link href="/practice/disability/leadership">Open a DSD leadership situation</Link> · <Link href="/practice/disability/accessible-hiring">Review a hiring decision</Link></aside></div>;
}
