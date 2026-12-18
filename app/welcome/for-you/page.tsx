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
      <p className="pac-welcome-lead">You may have a few minutes before a meeting or more time to explore a topic. Start with what would help you today.</p>
      <section aria-labelledby="for-staff">
        <h2 id="for-staff">For your own work</h2>
        <ul>
          <li>Get ready for a meeting, a decision or a hard conversation.</li>
          <li>Pick a short course and return to it when you need it.</li>
          <li>Look up research, laws and community background in one place.</li>
          <li>Practice with realistic situations before you face them at work.</li>
        </ul>
      </section>
      <section aria-labelledby="for-leaders">
        <h2 id="for-leaders">If you lead people</h2>
        <ul>
          <li>See how different leadership styles affect the people you lead.</li>
          <li>Explore sixteen styles in short videos and choose one idea to try.</li>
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
