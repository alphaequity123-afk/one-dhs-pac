import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { CompletedMark, TextDownload } from "@/components/clas-curriculum/actions";
import { Communities } from "@/components/intercultural-curriculum/communities";
import { BASE, companionText, PROGRESS_KEY } from "@/lib/intercultural-curriculum/curriculum";
import { communitiesFor, INTERCULTURAL } from "@/lib/intercultural-curriculum/data";
import "@/components/intercultural-curriculum/intercultural-curriculum.css";

export const metadata = { title: "Intercultural understanding in everyday work" };

/** The intercultural curriculum overview, moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9). */
export default function InterculturalCurriculumPage() {
  const modules = INTERCULTURAL.modules;
  const ids = modules.map(module => module.id);
  return <div className="intercultural-study">
    <details><summary>Download or share this curriculum</summary>
      <ResourceDownloads slug="intercultural-curriculum" title={INTERCULTURAL.title} noun="curriculum" download={`/api/downloads/page?path=${encodeURIComponent(BASE)}`} share={BASE} />
    </details>
    <nav aria-label="Intercultural learning"><Link prefetch={false} href="/learn/intercultural">Intercultural learning</Link></nav>
    <header><p className="intercultural-eyebrow">SELF-DIRECTED LEARNING</p><h1>{INTERCULTURAL.title}</h1><p>Bring curiosity, care and practical questions to the work in front of you.</p></header>
    <section><h2>A connected path, at your own pace</h2>
      <p>Follow one work example through seven parts, from noticing an assumption to listening and learning from a change. Choose the parts and resources that support your work.</p>
      <p>This learning is voluntary and individual. You can pause, revisit a section, and keep reflections to yourself. Leave names, case details and other private information out of learning notes.</p>
      <a className="intercultural-primary" href={`${BASE}/01`}>Start the curriculum</a>{" "}
      <TextDownload fileName="Intercultural-working-notes.txt" text={companionText(modules)} label="Download working notes" />
    </section>
    <ol className="intercultural-path">{modules.map(module => <li key={module.id}>
      <a href={`${BASE}/${module.id}`}><span>Part {Number(module.id)}</span><h2>{module.title}</h2></a>
      <CompletedMark id={module.id} ids={ids} storageKey={PROGRESS_KEY} text="Marked complete on this browser" paragraph />
    </li>)}</ol>
    <Communities items={communitiesFor()} />
  </div>;
}
