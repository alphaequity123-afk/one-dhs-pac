import Link from "next/link";
import { leadershipStyles } from "@/lib/leadership/styles";
import { discussionKitMoment } from "@/lib/leadership/discussion-kits";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return { title: "Team discussion kits" };
}

/** Index of the printable 20-minute team discussions, one per leadership style. */
export default function TeamKits() {
  const unit = currentUnit();
  const kits = leadershipStyles.map(style => ({ style, moment: discussionKitMoment(style.slug, unit.id) })).filter(k => k.moment);
  return <div className="team-kit">
    <header>

      <h1>Team discussion kits</h1>
      <p>Have 20 minutes at your next team meeting? Choose a situation your colleagues may recognize. You can print the discussion questions or share them on screen.</p>
    </header>
    <p><Link href="/learn/leadership/shared-decision-review">Shared decision review for supervisors</Link> · Compare who gets assignments, development opportunities, and recognition.</p>
    <ul className="team-kit-list">{kits.map(({ style, moment }) => <li key={style.slug}>
      <Link href={`/learn/leadership/styles/${style.slug}/team-kit`}>
        <strong>{style.name}</strong>
        <span>{moment!.situation.length > 150 ? `${moment!.situation.slice(0, moment!.situation.lastIndexOf(" ", 150))}…` : moment!.situation}</span>
      </Link>
    </li>)}</ul>
  </div>;
}
