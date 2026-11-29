import type { Metadata } from "next";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import "../welcome.css";

export const metadata: Metadata = { title: "What’s in it for you" };
export const dynamic = "force-dynamic";

export default function WhatIsInItForYouPage() {
  const unit = currentUnit();
  return <div className="pac-welcome">
    <header className="pac-welcome-band">
      <h1>What’s in it for you</h1>
      <p>{unit.name}</p>
    </header>
    <div className="pac-welcome-body">
      <p className="pac-welcome-lead">Some days you need an answer before a meeting. Other days you want to understand something better. This is for both.</p>
      <section aria-labelledby="for-staff">
        <h2 id="for-staff">If you’re staff</h2>
        <ul>
          <li>Get ready for a meeting, a decision or a hard conversation.</li>
          <li>Take short courses in any order, as far as you find useful.</li>
          <li>Look up research, laws and community background in one place.</li>
          <li>Practice with realistic situations before you face them at work.</li>
        </ul>
      </section>
      <section aria-labelledby="for-leaders">
        <h2 id="for-leaders">If you lead people</h2>
        <ul>
          <li>See how different leadership styles affect the people you lead.</li>
          <li>Find what to try next, in short video courses on sixteen styles.</li>
          <li>Use planning tools to think through a meeting or a decision.</li>
          <li>Share a course or a page with your team to talk about together.</li>
        </ul>
      </section>
      <div className="pac-welcome-actions">
        <a className="pac-welcome-open" href="/?enter=1">Open</a>
        <Link className="pac-welcome-why" href="/welcome">Back to welcome</Link>
      </div>
    </div>
  </div>;
}
