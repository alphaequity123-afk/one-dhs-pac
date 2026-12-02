import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import "./welcome.css";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

/**
 * Owner decision 2026-11-29: people arrive here first, by the web address or the QR code, with no sign-in.
 * "Open" goes to the landing page; "What’s in it for you" explains the benefit first.
 *
 * Owner decision 2026-12-01: the opening is the department's own slide, which he supplied: the mark on
 * white, a navy band on the slide's centre carrying this application's name with the tagline beneath it,
 * and grey from the band to the foot. One slide per application. The photograph is gone.
 */
export default function WelcomePage() {
  const unit = currentUnit();
  return <div className="pac-welcome">
    <header className="pac-welcome-head">
      {/* The owner's own department slide. The heading is kept for structure and for screen readers;
          it is not shown, because the slide already carries the name. */}
      <h1 className="pac-sr-only">{unit.name}</h1>
      <Image className="pac-welcome-opening" src={`/images/welcome/opening-${unit.id}.webp`} width={1496} height={531}
        alt={`${unit.name}. A place to learn, plan and act.`} priority sizes="100vw" />
      {/* The slide's grey, continued as real page area so Open is a button and the code stays sharp. */}
      <div className="pac-welcome-grey"><div className="pac-welcome-grey-in">
        {/* A plain link, so the request reaches the server and the visit is remembered. */}
        <a className="pac-welcome-open" href="/?enter=1">Open</a>
        <figure className="pac-welcome-qr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/images/welcome/${unit.id}-qr.svg`} width={150} height={150} alt={`QR code that opens ${unit.name}`} />
          <figcaption>Scan to open on your phone</figcaption>
        </figure>
      </div></div>
    </header>
    <div className="pac-welcome-body">
      <ul className="pac-welcome-benefits">
        <li><strong>Help with what’s in front of you</strong><span>A meeting, a decision or a conversation.</span></li>
        <li><strong>Learn at your own pace</strong><span>Courses, research and community background.</span></li>
        <li><strong>Try it before it counts</strong><span>Realistic situations with honest feedback.</span></li>
      </ul>
      <div className="pac-welcome-actions">
        <Link className="pac-welcome-why" href="/welcome/for-you">What’s in it for you</Link>
      </div>
      <p className="pac-welcome-note">No sign-in. Using it is your choice, so start wherever it helps.</p>
      <p className="pac-welcome-owner">Property of Gary Banks</p>
    </div>
  </div>;
}
