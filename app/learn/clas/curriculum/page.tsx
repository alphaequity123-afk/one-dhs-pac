import { unitId } from "@/lib/unit";
import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { WalkthroughPlaylist, type WalkthroughItem } from "@/components/clas-curriculum/walkthrough-playlist";
import { CompletedMark, ShareClasCollection, TextDownload } from "@/components/clas-curriculum/actions";
import { BASE, minutes, STANDARDS_URL, workbookText } from "@/lib/clas-curriculum/curriculum";
import { CLAS, jobAidIds } from "@/lib/clas-curriculum/data";
import "@/components/clas-curriculum/clas-curriculum.css";

export const metadata = { title: "National Culturally and Linguistically Appropriate Services Standards: putting equity into your work" };

/** The CLAS curriculum overview, moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9). */
export default function ClasCurriculumPage() {
  const aids = jobAidIds();
  const ids = CLAS.modules.map(module => module.id);
  const walkthroughs: WalkthroughItem[] = CLAS.modules.flatMap(module => module.walkthrough ? [{ id: module.id, title: module.title, walkthrough: module.walkthrough }] : []);
  return <div className="clas-study">
    <details className="clas-details"><summary>Download or share this curriculum</summary>
      <ResourceDownloads slug="clas-curriculum" title={CLAS.title} noun="curriculum" download={`/api/downloads/page?path=${encodeURIComponent(BASE)}`} share={BASE} />
    </details>
    <nav aria-label="CLAS learning">
      <Link prefetch={false} href="/access-and-support#language">DHS language assistance</Link>
      <Link prefetch={false} href="/learn/clas/collection">Shareable curriculum collection</Link>
      <Link prefetch={false} href="/learn/clas">National Culturally and Linguistically Appropriate Services Standards collection</Link>
    </nav>
    <header>
      <p className="clas-study-eyebrow">SELF-DIRECTED LEARNING</p>
      <h1>{CLAS.title}</h1>
      <p className="clas-study-lede">Follow one work example from understanding a barrier to planning and reviewing an improvement.</p>
    </header>
    {unitId() !== "dsd" && walkthroughs.length > 0 && <div className="clas-media-panel clas-media-panel--audio" role="group" aria-label="Podcast">
      <section aria-labelledby="listen"><h2 id="listen">Listen to the full walkthrough</h2>
        <p>Two voices discuss the whole curriculum, one chapter per part. Listen here from start to finish, or open any part to hear its chapter with a synced transcript. The lessons stand on their own; this is a second, deeper pass.</p>
        <WalkthroughPlaylist items={walkthroughs} />
      </section>
    </div>}
    <ShareClasCollection />
    <section aria-labelledby="start"><h2 id="start">A connected path you can use at your own pace</h2>
      <p>Begin with the person’s experience, then explore communication, responsibility, participation and improvement. Every part includes recorded guidance, a synced transcript, decisions to practice, a working note that builds into your own plan and, where available, a one-page job aid.</p>
      <p>You do not need a group. You can pause, revisit a lesson or use the sample service notice. Reflection is optional and does not need to be shared. Leave names, case details and other private information out of learning notes.</p>
      <a className="clas-study-primary" href={`${BASE}/01`}>Start the curriculum</a>{" "}
      <TextDownload fileName="CLAS-personal-working-notes.txt" text={workbookText(CLAS)} label="Download the companion working notes" />
    </section>
    <ol className="clas-study-path">{CLAS.modules.map(module => <li key={module.id}>
      <a href={`${BASE}/${module.id}`}><span>Part {Number(module.id)}</span><h2>{module.title}</h2></a>
      <p>{module.deliverable}</p>
      {module.durationSeconds > 0 && <p>Video: about {minutes(module.durationSeconds)} minutes, plus time for your own practice.</p>}
      <p>CLAS standards: {module.standards.join(", ")}<CompletedMark id={module.id} ids={ids} /></p>
      {aids.includes(module.id) && <p><a href={`${BASE}/${module.id}/job-aid`}>One-page job aid for Part {Number(module.id)}</a></p>}
    </li>)}</ol>
    <section><h2>Where the standards fit</h2>
      <p>These brief descriptions help you find the relevant lesson. Read the original standards for their complete wording.</p>
      <ol>{CLAS.standards.map(standard => <li key={standard.number}><a href={`${BASE}/${standard.lesson}`}>{standard.focus}</a></li>)}</ol>
    </section>
    <section><h2>Use the standards alongside current guidance</h2>
      <p>This curriculum connects the National Culturally and Linguistically Appropriate Services Standards to individual work. It does not replace agency requirements, specialist guidance or approval processes. Identify what you can change and where coordination is needed.</p>
      <a href={STANDARDS_URL} target="_blank" rel="noreferrer">Read the current National Culturally and Linguistically Appropriate Services Standards</a>
    </section>
  </div>;
}
