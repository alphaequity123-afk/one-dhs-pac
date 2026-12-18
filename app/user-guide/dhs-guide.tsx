import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { GuideDemonstrations } from "@/components/guide-demonstrations";


export function DhsGuide() {
  const unit = currentUnit();
  return <div className="shell user-guide article-layout">
    <p className="crumbs"><Link href="/">{unit.short}</Link></p>
    <h1>How to use {unit.short}</h1>
    <p>Think of a conversation, notice or decision you’re preparing for. You can <a href="#demonstrations-title">watch a short demonstration</a> or go straight to the help you need.</p>
    <h2>Where could I start?</h2>
    <p>Pick a task on the <Link href="/">home page</Link>, search the <Link href="/library">Library</Link> for a source or bring a question to <Link href="/ask">Ask</Link>. Leave out names and private details. For a policy decision, check the original source to see what applies.</p>
    <h2>Who else works on this?</h2>
    <p>In <Link href="/work">Your work</Link>, choose a role close to yours or see how a colleague might approach the same task. <Link href="/areas">Across DHS</Link> can help you find the team responsible for a service.</p>
    <h2>Can I practice before a meeting?</h2>
    <p>Try a conversation in <Link href="/culture-navigator">Culture Navigator</Link>. You can compare responses and decide what might work for you. In <Link href="/learn">Learn</Link>, Cultural Humility and Psychological Safety offer examples for all staff and for particular roles.</p>
    <h2>How could this work in my area?</h2>
    <p>See how the <Link href="/areas/dsd">Disability Services Division</Link>, part of Aging and Disability Services, approaches this work. What would you keep, and what would you change for the people your team serves?</p>
    <GuideDemonstrations />
  </div>;
}
