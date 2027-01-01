import Image from "next/image";
import { insidePhotos } from "@/lib/essentials/inside-photos";
import "./inside-dsd.css";
import { InsideDsdIdeaForm } from "@/components/inside-dsd-idea-form";
import { readInsideUpdates } from "@/lib/inside-updates";
import { insideDsdSections } from "@/lib/inside-dsd";

export const metadata = { title: "Inside DSD", description: "Stories, ideas and connections from across the Disability Services Division." };

const waysIn = [
  [
    "Write an invitation or update",
    "Draft a few lines to share with colleagues across the division.",
    "/one-dsd/amplify/inside-item"
  ],
  [
    "Amplify Equity",
    "Start a book club, host a conversation or learn with a colleague.",
    "/one-dsd/amplify"
  ],
  [
    "One DSD Team",
    "Bring an idea to your section and find out how to hear back.",
    "/one-dsd/team"
  ]
] as const;

export const dynamic = "force-dynamic";
export default async function InsideDSD() {
  const { updates, available } = await readInsideUpdates();
  const { happening, showHappening, showHeard } = insideDsdSections(updates);
  return <div className="inside-dsd">
    <div className="inside-opening">
      <div className="inside-hero">
        <div className="inside-copy">
          <h1>Inside DSD</h1>
          <p className="inside-tagline">Find your place in One DSD.</p>
          <p className="inside-lead">Stories, ideas and connections from across our division. Share a win or suggest a change to help your team.</p>
          <div className="inside-actions">
            <a className="inside-share" href="#inside-idea">{available ? "Share an idea" : "Draft an idea"}</a>
            <a href="#take-part">Explore Inside DSD</a>
          </div>
        </div>
        <div className="inside-mosaic">
          {insidePhotos.map(photo => <Image key={photo.src} {...photo} loading="eager" sizes="(max-width: 62rem) 48vw, 28vw" />)}
        </div>
      </div>
    </div>
    <div className="inside-body">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/one-dsd/amplify">Amplify Equity</a> › Inside DSD</nav>
    <section className="inside-explore" aria-labelledby="take-part">
      <h2 id="take-part" tabIndex={-1}>Where would you like to start?</h2>
      <div className="inside-paths">
        {waysIn.map(([title, description, href]) => <a key={href} href={href}>
          <strong>{title}</strong><span>{description}</span>
        </a>)}
      </div>
    </section>
    <section className="inside-feature" aria-labelledby="inside-feature-title">
      <Image src="/essentials/conversation-3840.avif" alt="Colleagues in conversation." width={3840} height={2560} sizes="(min-width: 800px) 45vw, 100vw" />
      <div className="inside-feature-text">
        <p className="inside-eyebrow">A space for all of us</p>
        <h2 id="inside-feature-title">A place to connect and celebrate</h2>
        <p>Every day, people across DSD bring ideas, care and creativity to their work. Inside DSD is a place to share what we are learning, recognize progress and stay connected across teams.</p>
        <p>Everyone is welcome. Take a look around, and participate in the ways that feel right for you.</p>
        <div className="inside-connections">
          <a href="/one-dsd/amplify/gatherings">Gatherings</a>
          <a href="/one-dsd/amplify/mentoring">Mentoring</a>
        </div>
      </div>
    </section>
    {showHappening ? <section aria-labelledby="inside-news"><div className="inside-section-heading"><div><p className="inside-eyebrow">Around the division</p><h2 id="inside-news">What’s happening in DSD</h2></div><p>News and moments worth sharing, together in one place.</p></div><div className="inside-grid">{happening.map(card => <article className="inside-card" key={card.id}><span className="inside-label">{card.label}</span><h3>{card.title}</h3>{card.items.map(item => <div className="inside-update" key={item.title}><h4>{item.href ? <a href={item.href}>{item.title}</a> : item.title}</h4><p>{item.text}</p></div>)}</article>)}</div></section> : null}
    <section className={showHeard ? "inside-ideas" : "inside-ideas inside-ideas-single"} aria-labelledby="inside-ideas-title"><div><p className="inside-eyebrow">Your voice matters</p><h2 id="inside-ideas-title">There’s room for your ideas</h2><p>Share an idea, celebrate something meaningful, or tell us what could make our work together even better. Participation is always your choice.</p><InsideDsdIdeaForm available={available} /></div>{showHeard ? <div className="inside-heard"><h3>You said, we heard</h3><p>Themes from your ideas and what happened next.</p>{updates.map(update=><article className="inside-update" key={update.id}><h4>{update.title}</h4><p>{update.summary}</p></article>)}</div> : null}</section>
    </div>
  </div>;
}
