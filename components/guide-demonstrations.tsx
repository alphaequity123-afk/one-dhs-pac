import Link from "next/link";
import demonstrations from "@/data/guide-demonstrations.json";
import { FullTutorial } from "@/components/full-tutorial";
import { MediaFailure } from "@/components/media-failure";
import { currentUnit } from "@/lib/unit";

export function GuideDemonstrations() {
  return <section aria-labelledby="demonstrations-title">
    <h2 id="demonstrations-title">See the steps in action</h2>
    <p>These short screen demonstrations show how to find a pathway, move into practice and return to your work. They use the application with fictional examples and skip the time you would spend studying or preparing your notes.</p>
    <p>Geffen narrates each demonstration, accompanied by the familiar individual learning guides and matching English captions. Use the player to pause or revisit a step, or open the written steps below it.</p>
    <FullTutorial appName={currentUnit().short} />
    <nav aria-label="Choose a demonstration"><ul>{demonstrations.map(d => <li key={d.id}><a href={`#demo-${d.id}`}>{d.title}</a> <span className="meta">· {d.durationLabel}</span></li>)}</ul></nav>
    {demonstrations.map(d => <article key={d.id} id={`demo-${d.id}`} style={{ marginBlock: "2.5rem", scrollMarginTop: "1rem" }}>
      <h3>{d.title}</h3>
      <p>{d.description}</p>
      <MediaFailure message="This recording could not be loaded. Follow the written steps below, or try again."><video controls playsInline preload="none" width={1600} height={1100} poster={`/guide-videos/${d.id}.upscaled-4k.webp`} style={{ width: "100%", height: "auto", background: "#003865" }} aria-label={`${d.title}: narrated screen demonstration`}>
        <source src={`/guide-videos/${d.id}.mp4`} type="video/mp4" />
        <track kind="captions" srcLang="en" label="English" src={`/guide-videos/${d.id}.vtt`} />
        Your browser cannot play this video. Use the written steps below.
      </video></MediaFailure>
      <details><summary>Follow the written steps for {d.title}</summary><ol>{d.steps.map((step,i) => <li key={i}>{step.replace(/^\d+\.\s*/, "")}</li>)}</ol></details>
      <p><Link href={d.href} aria-label={`Try ${d.title} in the application`}>Try this in the application</Link> · <a href={`/guide-videos/${d.id}.txt`} download aria-label={`Download the written steps for ${d.title}`}>Download the steps</a> · <a href={`/guide-videos/${d.id}.vtt`} download aria-label={`Download English captions for ${d.title}`}>Download captions</a></p>
    </article>)}
  </section>;
}
