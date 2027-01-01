import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageHref } from "@/lib/leadership/program";
import { getStyle, guideDownloads, leadershipStyles, styleGroups, styleHref, styleScenarioId, type LabeledItem } from "@/lib/leadership/styles";
import { currentUnit } from "@/lib/unit";
import { leadershipSequence } from "@/lib/leadership/styles/consequences";
import { labelFor } from "@/components/leadership-chart";
import { StyleCourse } from "@/components/style-course";
import practices from "@/data/leadership-cases.json";
import chapters from "@/data/leadership-chapters.json";
import films from "@/data/leadership-films.json";

import { momentFor } from "@/lib/leadership/in-the-moment";
import { podcastFor } from "@/lib/leadership/style-podcasts";
import { StylePodcast } from "@/components/style-podcast";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return leadershipStyles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const style = getStyle((await params).slug);
  if (!style) notFound();
  return { title: labelFor(style.slug)+" Leadership", description: style.summary };
}

function Labeled({ items }: { items: LabeledItem[] }) {
  return <ul className="style-list">{items.map(item => <li key={item.label + item.text}>
    {item.label ? <><strong>{item.label}.</strong> </> : null}{item.text}
  </li>)}</ul>;
}

const reviewAreas: Array<[keyof NonNullable<ReturnType<typeof getStyle>>["swot"], string]> = [
  ["helps", "Strengths to build on"],
  ["falls_short", "Where to adapt"],
  ["on_purpose", "Opportunities for growth"],
  ["at_risk", "Effects to watch"],
];

export default async function StylePage({ params }: Props) {
  const style = getStyle((await params).slug);
  if (!style) notFound();
  const unit = currentUnit();
  const group = styleGroups.find(g => g.id === style.group)!;
  const index = leadershipSequence.findIndex(s => s.slug === style.slug);
  const previous = leadershipSequence[index - 1];
  const next = leadershipSequence[index + 1];
  const related = style.related.map(slug => getStyle(slug)!).filter(Boolean);
  const downloads = guideDownloads(unit.id);
  const moment = momentFor(style.slug, unit.id);
  const podcast = podcastFor(style.slug);
  const film = films[style.slug as keyof typeof films];
  const unitKey=style.slug as keyof typeof practices;
  const {behavior,impact,response,reflection}=leadershipSequence[index];
  const words = JSON.stringify([style.look, style.swot, style.impact]).split(/\s+/).length;
  return <article className="style-page article-layout">
    <header className="style-head article-head">
      <Link className="article-tag" href={`/learn/leadership?full=1&watch=styles#compare-${style.slug}`}>{group.title}</Link>
      <h1>{film?.title ?? style.name}</h1>
      <p className="article-meta"><Link href="/learn/leadership?full=1&watch=styles#styles">All 16 leadership styles</Link><Link href="/learn/leadership?full=1&watch=styles#leadership-overview">Choosing how to lead</Link></p>
      <p className="article-lede">{style.summary}</p>
      <StyleCourse key={style.slug} moment={moment} films={[film,...chapters[unitKey]]} guide={style} study={practices[unitKey]} division={unit.id==="dsd"} chart={{behavior,impact,response,reflection}} next={next?{url:styleHref(next.slug),name:labelFor(next.slug)+" Leadership"}:undefined} />
    </header>
    <details className="lead-extras ls-more"><summary>Full reference guide and additional practice · {Math.max(4, Math.round(words / 230))} min read</summary>
      {podcast && <details className="lead-extras"><summary>Listen to the companion conversation</summary><StylePodcast podcast={podcast} styleName={style.name} /></details>}
      <p>{style.opener}</p>
      <div className="style-brief"><h2>How it affects staff</h2><p>{style.staff}</p></div>
      <nav aria-label="On this page" className="style-contents">
        <a href="#looks">What it looks like</a><a href="#helps">Strengths and opportunities</a><a href="#affects">How it affects staff and fair service</a>{moment ? <a href="#moment">In the moment</a> : null}<a href="#do">What to do</a><a href="#practice">Practice it</a>
      </nav>
    <section id="looks" aria-labelledby="looks-title">
      <h2 id="looks-title">What it looks like</h2>
      {style.look.paragraphs.map(text => <p key={text}>{text}</p>)}
      {style.look.behaviors.length ? <><h3>What you might notice</h3><Labeled items={style.look.behaviors} /></> : null}
    </section>

    <section id="helps" aria-labelledby="helps-title">
      <h2 id="helps-title">Strengths and opportunities</h2>
      <div className="style-swot">{reviewAreas.map(([key, title]) => <div key={key}>
        <h3>{title}</h3>{style.swot[key].map(text => <p key={text}>{text}</p>)}
      </div>)}</div>
    </section>

    <section id="affects" aria-labelledby="affects-title">
      <h2 id="affects-title">How it affects staff and fair service</h2>
      {style.impact.intro.map(text => <p key={text}>{text}</p>)}
      {style.impact.points.map(point => <div key={point.title} className={`style-point style-point-${point.tone}`}>
        <p className="style-tone">{point.tone === "help" ? "Strengths to build on" : "Where to take care"}</p>
        <h3>{point.title}</h3>
        {point.text.map(text => <p key={text}>{text}</p>)}
      </div>)}
    </section>

    <section id="do" aria-labelledby="do-title">
      <h2 id="do-title">What to do</h2>
      {style.impact.what_to_do_intro ? <p>{style.impact.what_to_do_intro}</p> : null}
      <Labeled items={style.impact.what_to_do} />
    </section>

    <section id="practice" aria-labelledby="practice-title" className="style-next">
      <h2 id="practice-title">Practice it</h2>
      <p>Try a short scenario that asks how you would use this style in a real decision, then bring a question of your own to Ask.</p>
      <div className="leadership-actions">
        <Link className="button" href={pageHref(styleScenarioId(style.slug))}>Work through a scenario</Link>
        <Link href={`/ask?q=${encodeURIComponent(`How can I recognize ${style.name.toLowerCase()} in my own work, and what should I try instead when it is not serving my team?`)}`}>Ask about this style</Link>
      </div>
      {related.length ? <>
        <h3>Often compared with</h3>
        <ul className="style-related">{related.map(r => <li key={r.slug}><Link href={styleHref(r.slug)}>{labelFor(r.slug)} Leadership</Link><span>{r.summary}</span></li>)}</ul>
      </> : null}
    </section>

    </details>
    <nav className="style-pager" aria-label="Other styles">
      {previous ? <Link href={styleHref(previous.slug)}>Previous · {labelFor(previous.slug)} Leadership</Link> : <span />}
      <Link href="/learn/leadership?full=1&watch=styles#styles">All leadership styles</Link>
      {next ? <Link href={styleHref(next.slug)}>Next · {labelFor(next.slug)} Leadership</Link> : <span />}
    </nav>
    <p className="style-download">The full guide to all the styles: <a href={downloads.docx} download>Word</a> · <a href={downloads.pdf} download>PDF</a></p>
  </article>;
}
