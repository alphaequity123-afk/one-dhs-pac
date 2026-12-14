import Link from "next/link";
import Image from "next/image";
import { TrainingCheck } from "@/components/training-check";
import { ACTION_PLAN, ALL_LINKS, COURSE, OBJECTIVES, ORIGINAL, SEGMENTS, type Scene } from "@/lib/program-integrity";

export const metadata = { title: "Program integrity" };

function SceneSlide({ scene }: { scene: Scene }) {
  return <div className="scene slide">
    <div className="slide-text">
      <p className="slide-label">People, Access and Culture</p>
      <ul className="on-screen">{scene.onScreen.map(line => <li key={line}>{line}</li>)}</ul>
      {scene.text.map(p => <p key={p}>{p}</p>)}
      {scene.contacts?.length ? <ul>{scene.contacts.map(k => <li key={k.label + k.value}>{k.label}: {k.href ? <a href={k.href}>{k.value}</a> : k.value}</li>)}</ul> : null}
      {scene.links?.length ? <ul>{scene.links.map(l => <li key={l.href + l.label}><a href={l.href}>{l.label}</a></li>)}</ul> : null}
    </div>
    <Image className="slide-figure" loading="eager" src={`/images/learning-guides/${scene.figure}.upscaled-4k.webp`} alt="" width={941} height={1672} sizes="(max-width: 700px) 90px, 160px" />
  </div>;
}

/** The county and Tribal Program Integrity resource from MinnesotaPartnerLink, set out as a One DSD Learn course. */
export default function ProgramIntegrityPage() {
  const sources = Array.from(new Map(ALL_LINKS.filter(l => l.href.startsWith("https://")).map(l => [l.href, l])).values());
  return <div className="shell training article-layout">
    <p className="crumbs"><Link href="/learn">Learn</Link></p>
    <h1>{COURSE.title}</h1>
    <p className="lede-text">{COURSE.subtitle}</p>
    <p className="meta">{COURSE.meta}</p>

    <section className="reading">
      <h2>What you will practice</h2>
      <ul>{OBJECTIVES.map(o => <li key={o}>{o}</li>)}</ul>
    </section>

    {SEGMENTS.map((seg, n) => <section key={seg.id} className="training-segment" aria-labelledby={`seg-${seg.id}`}>
      <h2 id={`seg-${seg.id}`}>{n + 1}. {seg.title}</h2>
      <p className="meta">About {seg.minutes} minutes</p>
      {seg.scenes.map(scene => <SceneSlide key={scene.id} scene={scene} />)}
      {seg.check ? <TrainingCheck prompt={seg.check.prompt} options={seg.check.options} /> : null}
      {seg.reflection.length ? <div className="reflect"><h3>Reflect</h3><ul>{seg.reflection.map(r => <li key={r}>{r}</li>)}</ul></div> : null}
    </section>)}

    <section className="reading">
      <h2>Your action plan</h2>
      <ul>{ACTION_PLAN.map(a => <li key={a}>{a}</li>)}</ul>
    </section>

    <section className="reading">
      <h2>Sources</h2>
      <ul>{sources.map(s => <li key={s.href}><a href={s.href}>{s.label}</a></li>)}</ul>
      <p className="meta">Adapted from <a href={ORIGINAL.href}>{ORIGINAL.label}</a>, a Department of Human Services resource for counties and Tribes. Use the agency pages for anything you act on.</p>
    </section>
  </div>;
}
