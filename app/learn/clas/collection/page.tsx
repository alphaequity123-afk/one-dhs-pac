import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { ShareClasCollection } from "@/components/clas-curriculum/actions";
import { BASE, STANDARDS_URL } from "@/lib/clas-curriculum/curriculum";
import { CLAS, jobAidIds } from "@/lib/clas-curriculum/data";
import { byUnit } from "@/lib/unit";
import "@/components/clas-curriculum/clas-curriculum.css";

export const metadata = {
  title: "CLAS curriculum collection",
  description: "Nine connected CLAS lessons, videos, discussion audio, transcripts, practice activities and planning resources in one shareable collection.",
};

/** The shareable CLAS collection, moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9). */
export default function ClasCollectionPage() {
  const aids = jobAidIds();
  // The welcome QR code opens this site's own front door.
  const qr = byUnit({
    dsd: { heading: "Open the One DSD app with the welcome QR code", text: "Scan the QR code on the welcome image with a phone or tablet to open the One DSD app. The code opens the main app; use the collection link above to go directly to this CLAS curriculum.", src: "/images/welcome/dsd-qr.svg", alt: "Scan to open the One DSD app", larger: { src: "/images/welcome/one-dsd-entry-larger-text-4k.png", alt: "One DSD welcome image with a QR code that opens the main app", caption: "Scan this larger QR code to open One DSD." } },
    dhs: { heading: "Open the One DHS app with the welcome QR code", text: "Scan the QR code with a phone or tablet to open the One DHS app. The code opens the main app; use the collection link above to go directly to this CLAS curriculum.", src: "/images/welcome/dhs-qr.svg", alt: "Scan to open the One DHS app", larger: null },
  });
  return <div className="clas-study">
    <nav aria-label="CLAS learning"><Link prefetch={false} href="/learn/clas">All CLAS resources</Link></nav>
    <header>
      <p className="clas-study-eyebrow">A SHAREABLE LEARNING COLLECTION · NINE PARTS</p>
      <h1>CLAS curriculum collection</h1>
      <p className="clas-study-lede">Put culturally and linguistically appropriate services into everyday practice.</p>
      <p>Follow one work example through nine connected lessons, from understanding a barrier to planning and reviewing an improvement. Use the collection on your own or share it with colleagues.</p>
      <a className="clas-study-primary" href={`${BASE}/01`}>Start with Part 1</a>{" "}
      <a href={BASE}>Open the curriculum and listening overview</a>
    </header>
    <details className="clas-details"><summary>Download or share the curriculum</summary>
      <ResourceDownloads slug="clas-curriculum" title={CLAS.title} noun="curriculum" download={`/api/downloads/page?path=${encodeURIComponent(BASE)}`} share="/learn/clas/collection" />
    </details>
    <ShareClasCollection />
    <section aria-labelledby="welcome-qr" className="clas-collection-qr"><h2 id="welcome-qr">{qr.heading}</h2>
      <p>{qr.text}</p>
      <a href="/"><img src={qr.src} alt={qr.alt} width="320" height="320" /></a>
      {qr.larger && <><p>{qr.larger.caption}</p><a href="/"><img src={qr.larger.src} alt={qr.larger.alt} width="960" height="540" loading="lazy" /></a></>}
      <p><a href="/">Open the welcome page</a></p>
    </section>
    <section aria-labelledby="collection-lessons"><h2 id="collection-lessons">The nine-part curriculum</h2>
      <p>Each lesson includes a video, discussion audio, full text, captions and individual practice. Pause and return at your own pace.</p>
      <ol className="clas-study-path">{CLAS.modules.map(module => <li key={module.id}>
        <span>Part {Number(module.id)} · Standards {module.standards.join(", ")}</span>
        <h2><a href={`${BASE}/${module.id}`}>{module.title}</a></h2>
        <p>{module.deliverable}</p>
        {aids.includes(module.id) && <a href={`${BASE}/${module.id}/job-aid`}>Open the one-page job aid</a>}
      </li>)}</ol>
    </section>
    <section><h2>Put your learning into practice</h2>
      <ul>
        <li><a href="/practice/clas">Cultural and language access planning worksheet</a></li>
        <li><a href="/documents/engagement/clas-implementation-checklist.pdf">Implementation checklist and action worksheet (PDF)</a></li>
        <li><a href={STANDARDS_URL}>Original National Culturally and Linguistically Appropriate Services Standards</a></li>
      </ul>
      <p>Use a non-sensitive work example. Keep official records in approved systems and confirm the current requirements and procedures for your role.</p>
    </section>
  </div>;
}
