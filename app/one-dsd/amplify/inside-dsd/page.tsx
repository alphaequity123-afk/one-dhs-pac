import Link from "next/link";
import Image from "next/image";
import "./inside-dsd.css";
import { InsideDsdIdeaForm } from "@/components/inside-dsd-idea-form";
import { databaseConfigured, sql } from "@/lib/db";
import { insideDsdSections, type InsideUpdate } from "@/lib/inside-dsd";

export const metadata = { title: "Inside DSD", description: "Stories, ideas and connections from across the Disability Services Division." };

export const dynamic = "force-dynamic";
export default async function InsideDSD() {
  let updates: InsideUpdate[] = [];
  if (databaseConfigured()) { try { updates=await sql()<typeof updates>`select id,title,summary from inside_dsd_updates order by published_at desc limit 20`; } catch { /* Keep the newsletter available if the update store is unavailable. */ } }
  // Only sections with real content are shown; they return when content is added (lib/inside-dsd.ts).
  const { happening, showHappening, showHeard } = insideDsdSections(updates);
  return <div className="shell inside-dsd">
    <nav aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/one-dsd/amplify">Amplify Equity</Link> / Inside DSD</nav>
    <header className="inside-header"><p className="inside-eyebrow">A space for all of us</p><h1>Inside DSD</h1><p className="inside-lead">Stories, ideas and connections from across our division.</p><p>Come as you are. Explore what colleagues are doing, discover helpful resources and share in the small moments that make our work together meaningful.</p></header>
    <section className="inside-feature" aria-labelledby="inside-feature-title"><div className="inside-feature-text"><p className="inside-eyebrow">Welcome to Inside DSD</p><h2 id="inside-feature-title">A place to connect and celebrate</h2><p>Every day, people across DSD bring ideas, care and creativity to their work. Inside DSD is a place to share what we are learning, recognize progress and stay connected across teams.</p><p>Everyone is welcome. Take a look around, and participate in the ways that feel right for you.</p></div><Image src="/images/home/people-access-culture-hero-team-4k.jpg" alt="Colleagues gathered around a table" width={1200} height={800} sizes="(min-width: 800px) 45vw, 100vw" /></section>
    {showHappening ? <section aria-labelledby="inside-news"><div className="inside-section-heading"><div><p className="inside-eyebrow">Around the division</p><h2 id="inside-news">What’s happening in DSD</h2></div><p>News and moments worth sharing, together in one place.</p></div><div className="inside-grid">{happening.map(card => <article className="inside-card" key={card.id}><span className="inside-label">{card.label}</span><h3>{card.title}</h3>{card.items.map(item => <div className="inside-update" key={item.title}><h4>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</h4><p>{item.text}</p></div>)}</article>)}</div></section> : null}
    <section className={showHeard ? "inside-ideas" : "inside-ideas inside-ideas-single"} aria-labelledby="inside-ideas-title"><div><p className="inside-eyebrow">Your voice matters</p><h2 id="inside-ideas-title">There’s room for your ideas</h2><p>Share an idea, celebrate something meaningful, or tell us what could make our work together even better. Participation is always your choice.</p><InsideDsdIdeaForm available={databaseConfigured()} /></div>{showHeard ? <div className="inside-heard"><h3>You said, we heard</h3><p>Themes from your ideas and what happened next.</p>{updates.map(update=><article className="inside-update" key={update.id}><h4>{update.title}</h4><p>{update.summary}</p></article>)}</div> : null}</section>
    <section aria-labelledby="inside-links"><div className="inside-section-heading"><div><p className="inside-eyebrow">Keep exploring</p><h2 id="inside-links">A few useful places</h2></div></div><div className="inside-grid"><article className="inside-card"><h3><Link href="/one-dsd/amplify">Amplify Equity</Link></h3><p>Connect with colleagues and explore ways to participate.</p></article><article className="inside-card"><h3><Link href="/one-dsd/workplace">Your workplace</Link></h3><p>Find ideas and resources for everyday work.</p></article><article className="inside-card"><h3><Link href="/one-dsd/workplace/practice">Practice a workplace situation</Link></h3><p>Ten situations with a decision in them: meetings, hiring, feedback, workload, an accommodation request, who gets the visible work. Nothing is scored or kept.</p></article><article className="inside-card"><h3><Link href="/library">The Library</Link></h3><p>Explore learning, audio and resources at your own pace.</p></article></div></section>
  </div>;
}
