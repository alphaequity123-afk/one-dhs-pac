import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { currentUnit } from "@/lib/unit";
import { onboardingConfig, type UnitKey } from "@/lib/onboarding/content";

export function generateMetadata() {
  const unit = currentUnit();
  return {
    title: `Day-1 orientation handout · ${unit.short}`,
    description: `A one-page printable orientation sheet introducing equity and ${unit.name}.`,
  };
}

export default function DayOneHandoutPage() {
  const unit = currentUnit();
  const key: UnitKey = unit.id === "dsd" ? "dsd" : "dhs";
  const cfg = onboardingConfig(key);
  const pagePath = "/onboarding/day-1-handout";
  const docxHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=docx`;
  const pdfHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=pdf`;

  return (
    <article className="team-kit">
      <nav className="team-kit-back no-print" aria-label="Breadcrumb">
        <Link href="/">Home</Link> · <Link href="/onboarding">Onboarding and orientation</Link>
      </nav>

      <header>
        <h1>Welcome to {cfg.shortName}</h1>
        <p>{cfg.equityIntro}</p>
        <div className="downloads no-print" role="group" aria-label="Print or download Day-1 orientation handout">
          <PrintButton />
          <a className="chip-button" href={docxHref} download>Download Word</a>
          <a className="chip-button" href={pdfHref} download>Download PDF</a>
        </div>
      </header>

      <section aria-labelledby="handout-why">
        <h2 id="handout-why">How to use this guide</h2>
        <ul>
          <li>You’re welcome to start anywhere. There’s no sign-in or completion tracking.</li>
          <li>Try a guide when you’re preparing a meeting, reviewing a service decision or getting to know the team.</li>
          <li>{cfg.missionAnchor}</li>
        </ul>
      </section>

      <section aria-labelledby="handout-places">
        <h2 id="handout-places">Where to start in your first two weeks</h2>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Where to go</th>
                <th scope="col">When it helps</th>
              </tr>
            </thead>
            <tbody>
              {cfg.handoutHighlights.map(row => (
                <tr key={row.path}>
                  <td><Link href={row.path}><strong>{row.area}</strong></Link></td>
                  <td>{row.whenToUse}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="handout-open">
        <h2 id="handout-open">Open {cfg.shortName} on your phone or computer</h2>
        <p>Scan the QR code or use the link from your supervisor. A bookmark can help you find it again.</p>
        <figure style={{ margin: "1rem 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cfg.qrSrc} width={140} height={140} alt={`QR code that opens ${cfg.unitName}`} />
          <figcaption>{cfg.unitName}</figcaption>
        </figure>
      </section>
    </article>
  );
}
