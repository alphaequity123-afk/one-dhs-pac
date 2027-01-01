import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TeachingNote } from "@/components/teaching-note";
import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { MediaFailure } from "@/components/media-failure";
import { DEPTH_LADDER, DEPTH_VIDEO, REVIEW_GUIDANCE, REVIEW_PREPARATION, REVIEW_TOOLS, REVIEWS } from "@/lib/equity-review/review-hub";
import "@/components/equity-toolkit/equity-toolkit.css";

export const metadata: Metadata = {
  title: "Review a policy, process, or service change",
  description: "Every equity review considers intersectionality. How might disability, race, gender, language and other parts of a person’s life interact with this decision? Compare options with people affected, then check whose access improved and who still faces barriers.",
};

/** Addresses the original application still serves are plain links, so the browser opens them as whole pages. */
function To({ href, children }: { href: string; children: ReactNode }) {
  const own = /^\/(?:equity-review(?:\/structural|\/working-group-plan)?|learn\/equity-toolkit(?:\/practice)?|ask|practice\/gp-\d+)$/.test(href);
  return own ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>;
}

/**
 * The equity review hub, moved from the original One DSD application at step 11 of docs/ONE-CODEBASE-PLAN.md
 * (lib/equity-review/review-hub.ts). One DHS opens the Equity Analysis Toolkit at this address (lib/unit-redirects.ts).
 */
export default function EquityReviewPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link> › Equity review</p>
    <h1>Review a policy, process, or service change</h1>
    <TeachingNote subject="equity-lens-and-equity-analysis-of-policy"/>
    <p className="reading">Every equity review considers intersectionality. How might disability, race, gender, language and other parts of a person’s life interact with this decision? Compare options with people affected, then check whose access improved and who still faces barriers.</p>
    <ResourceDownloads slug="equity-review" title="Review a policy, process, or service change" noun="page" download="/api/downloads/page?path=%2Fequity-review" share="/equity-review" />
    <section aria-labelledby="review-options">
      <h2 id="review-options">Choose a review</h2>
      <ul className="cards">{REVIEWS.map(review => <li key={review.href} className="card"><h3><To href={review.href}>{review.title}</To></h3><p>{review.summary}</p></li>)}</ul>
    </section>
    <section aria-labelledby="review-tools">
      <h2 id="review-tools">Tools for your review</h2>
      <ul className="cards">{REVIEW_TOOLS.map(tool => <li key={tool.id} id={tool.id === "analyze-document" ? "analyze-document" : tool.id === "working-group-plan" ? "working-group-plan" : undefined} className="card"><h3><To href={tool.href}>{tool.title}</To></h3><p>{tool.summary}</p></li>)}</ul>
    </section>
    <section aria-label="Guidance and support">
      <details className="toolkit-supporting" id="equity-analysis">
        <summary>How much analysis is enough?</summary>
        <p className="eyebrow">{DEPTH_LADDER.kicker}</p>
        <h2>{DEPTH_LADDER.title}</h2>
        <p className="reading">{DEPTH_LADDER.intro} <a href={DEPTH_LADDER.policyLink.href}>{DEPTH_LADDER.policyLink.label}</a>.</p>
        <ol className="cards">{DEPTH_LADDER.rungs.map(rung => <li key={rung.level} className="card">
          <p className="eyebrow">{rung.time}</p>
          <h3>{rung.level}</h3>
          <p>{rung.who}</p>
          <p className="meta">{rung.next}</p>
          <p><To href={rung.href}>{rung.label}</To>{"extra" in rung ? <><br /><To href={rung.extra.href}>{rung.extra.label}</To></> : null}</p>
        </li>)}</ol>
        <details>
          <summary>Watch a short explainer: {DEPTH_VIDEO.title} <span className="meta">({DEPTH_VIDEO.runtime})</span></summary>
          <p>{DEPTH_VIDEO.summary}</p>
          <MediaFailure transcript={DEPTH_VIDEO.transcript}>
            <video controls playsInline preload="none" poster={DEPTH_VIDEO.poster} aria-label={DEPTH_VIDEO.title} style={{ width: "100%", height: "auto" }}>
              <source src={DEPTH_VIDEO.src} type="video/mp4" />
              <track kind="captions" src={DEPTH_VIDEO.captions} srcLang="en" label="English" default />
            </video>
          </MediaFailure>
          <p className="meta"><a href={DEPTH_VIDEO.transcript}>Read the transcript</a> · <a href={DEPTH_VIDEO.captions}>Download the captions</a></p>
        </details>
      </details>
      <details className="toolkit-supporting" id="review-preparation">
        <summary>Prepare for a review</summary>
        <div className="reading">{REVIEW_PREPARATION.map(text => <p key={text}>{text}</p>)}</div>
      </details>
      <details className="toolkit-supporting" id="consultant-analysis">
        <summary>Guidance and related resources</summary>
        <div className="reading">
          {REVIEW_GUIDANCE.paragraphs.map(text => <p key={text}>{text}</p>)}
          <ul>{REVIEW_GUIDANCE.links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a>{"note" in link ? <span className="meta"> · {link.note}</span> : null}</li>)}</ul>
        </div>
      </details>
    </section>
  </article>;
}
