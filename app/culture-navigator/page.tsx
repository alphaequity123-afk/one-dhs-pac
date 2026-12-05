import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { CultureNavigator } from "@/components/culture-navigator";
import "./style.css";
export const metadata = { title: "Culture Navigator and Simulator", description: "Prepare, practice, and find a useful next step for cultural and organizational situations at work." };
export default function Page() {
  const unit = currentUnit();
  return <div className="shell culture-page"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/learn">Learn</Link> / Culture Navigator</nav><h1>Culture Navigator</h1><p className="lead">Make sense of a situation. Practice an approach. Find your next step.</p><p className="reading">Explore culture, access, and organizational decisions in {unit.short} work. The simulator gives you room to try a response and reconsider it. Ask offers optional support, and the practice plan helps you take the learning into your work.</p><p><Link href="/understanding-into-action">Explore Understanding into Action</Link> for seven principles to use in your work.</p><CultureNavigator unit={unit.id} families={JOB_FAMILIES.map(f => ({ id: f.id, title: f.title }))} /></div>;
}
