import Link from "next/link";
import demonstrations from "@/data/guide-demonstrations.json";
import { FullTutorial } from "@/components/full-tutorial";
import { currentUnit } from "@/lib/unit";

export function GuideDemonstrations() {
  return <section aria-labelledby="demonstrations-title">
    <h2 id="demonstrations-title">Follow the steps</h2>
    <p>These short walkthroughs show how to find a pathway, move into practice and return to your work. They use fictional examples.</p>
    <FullTutorial appName={currentUnit().short} />
    <nav aria-label="Choose a walkthrough"><ul>{demonstrations.map(d => <li key={d.id}><a href={`#demo-${d.id}`}>{d.title}</a></li>)}</ul></nav>
    {demonstrations.map(d => <article key={d.id} id={`demo-${d.id}`} style={{ marginBlock: "2.5rem", scrollMarginTop: "1rem" }}>
      <h3>{d.title}</h3>
      <p>{d.description}</p>
      <details><summary>Follow the steps<span className="sr-only">{`: ${d.title}`}</span></summary><ol>{d.steps.map((step,i) => <li key={i}>{step.replace(/^\d+\.\s*/, "")}</li>)}</ol></details>
      <p><Link href={d.href} aria-label={`Try ${d.title} in the application`}>Try this in the application</Link> · <a href={`/guide-videos/${d.id}.txt`} download aria-label={`Download the written steps for ${d.title}`}>Download the steps</a></p>
    </article>)}
  </section>;
}
