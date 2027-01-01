import Link from "next/link";
import introductions from "@/data/brief-introductions.json";
import { BriefAudio } from "@/components/brief-audio";
import { WhereThisFits } from "@/components/where-this-fits";
import { GOALS_PAGE } from "@/lib/essentials/goals-band";
import { sixGoals } from "@/lib/program/goal-map";
import { unitId } from "@/lib/unit";
import styles from "./community-lesson.module.css";

type Welcome = {
  title: string;
  transcript: string[];
  actions: Record<string, string> | null;
  recording?: { file: string; transcript: string };
};

function welcome(slug: string) {
  const id = slug.replace(/^community-/, "");
  return (introductions as Record<string, Welcome>)[id];
}

export function BriefIntroduction({ slug, title }: { slug: string; title: string }) {
  const intro = welcome(slug);
  if (!intro) return null;
  const [opening, ...rest] = intro.transcript;
  // Only offer a reviewed take when its exact spoken text still matches this edition.
  const track = intro.recording;
  const file = track && track.transcript === intro.transcript.join("\n\n") ? track.file : null;
  return <section className={styles.welcome} aria-label="Introduction" id="brief-introduction">
    <div className={styles.opening}>
      <h2 id="brief-introduction-title">{intro.title}</h2>
      <p>{opening}</p>
    </div>
    {file && <BriefAudio title={title} src={`/equity-toolkit-additions/audio/introductions/${file}`} />}
    <details>
      <summary>Read the rest of the introduction</summary>
      {rest.map(p => <p key={p}>{p}</p>)}
    </details>
  </section>;
}

export function BriefGoals({slug}: {slug:string}) {
  const actions = welcome(slug)?.actions;
  if (!actions) return null;
  return <details id="equity-in-this-brief" className={styles.connections}>
    <summary id="brief-goals-title">Six equity goals in practice</summary>
    <p>{unitId() === "dsd" ? "These six goals guide equity work in the Disability Services Division." : "These examples draw on the six equity goals of the Aging and Disability Services Administration."} Which of these choices comes up in your work?</p>
    <dl>{sixGoals().map(goal => <div key={goal.id}>
      <dt><Link href={`${GOALS_PAGE}#${goal.id}`}>{goal.title}</Link></dt>
      <dd>{actions[goal.id]}</dd>
    </div>)}</dl>
    <WhereThisFits place="community-brief" />
  </details>;
}
