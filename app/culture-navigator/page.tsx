import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { CultureNavigator } from "@/components/culture-navigator";
import "./style.css";

export const metadata = {
  title: "Culture Navigator",
  description: "Try a conversation or decision from your work. See how someone might respond and consider what you’d like to do next.",
};

export default function Page() {
  return <div className="shell culture-page">
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link> / <Link href="/learn">Learn</Link> / Culture Navigator
    </nav>
    <h1>Culture Navigator</h1>
    <CultureNavigator unit={currentUnit().id} families={JOB_FAMILIES.map(f => ({ id: f.id, title: f.title }))} />
  </div>;
}
