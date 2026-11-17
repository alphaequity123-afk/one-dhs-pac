import type { ReactNode } from "react";
import "./leadership.css";

export default function LeadershipLayout({ children }: { children: ReactNode }) {
  return <div className="shell leadership-shell">{children}</div>;
}
