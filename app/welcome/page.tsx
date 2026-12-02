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
 * Owner decision 2026-12-01: the opening is the department mark on white above a navy band carrying the
 * application's name and the tagline, replacing the photograph. The name is real text in the band, not
 * part of a picture, so it reads aloud, translates, and stays sharp at any size.
 */
export default function WelcomePage() {
  const unit = currentUnit();
  return <div className="pac-welcome">
    <header className="pac-welcome-head">
      <div className="pac-welcome-mark">
        <Image className="pac-welcome-logo" src="/images/dhs-logo.png" width={638} height={136} alt="Minnesota Department of Human Services" priority />
      </div>
      <div className="pac-welcome-band">
        <h1>{unit.name}</h1>
        <p>A place to learn, plan and act.</p>
      </div>
    </header>
    <div className="pac-welcome-body">
      <ul className="pac-welcome-benefits">
        <li><strong>Help with what’s in front of you</strong><span>A meeting, a decision or a conversation.</span></li>
        <li><strong>Learn at your own pace</strong><span>Courses, research and community background.</span></li>
        <li><strong>Try it before it counts</strong><span>Realistic situations with honest feedback.</span></li>
      </ul>
      <div className="pac-welcome-actions">
        {/* A plain link, so the request reaches the server and the visit is remembered. */}
        <a className="pac-welcome-open" href="/?enter=1">Open</a>
        <Link className="pac-welcome-why" href="/welcome/for-you">What’s in it for you</Link>
      </div>
      <p className="pac-welcome-note">No sign-in. Using it is your choice, so start wherever it helps.</p>
      <figure className="pac-welcome-qr">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/images/welcome/${unit.id}-qr.svg`} width={180} height={180} alt={`QR code that opens ${unit.name}`} />
        <figcaption>Scan to open on your phone</figcaption>
      </figure>
      <p className="pac-welcome-owner">Property of Gary Banks</p>
    </div>
  </div>;
}
