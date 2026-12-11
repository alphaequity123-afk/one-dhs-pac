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
        <p className="eyebrow">One-page welcome handout · {cfg.unitName}</p>
        <h1>Welcome: equity in our everyday work</h1>
        <p>{cfg.equityIntro}</p>
        <div className="downloads no-print" role="group" aria-label="Print or download Day-1 orientation handout">
          <PrintButton />
          <a className="chip-button" href={docxHref} download>Download Word</a>
          <a className="chip-button" href={pdfHref} download>Download PDF</a>
        </div>
      </header>

      <section aria-labelledby="handout-why">
        <h2 id="handout-why">What {cfg.shortName} is—and is not</h2>
        <ul>
          <li><strong>Open to everyone:</strong> No sign-in, no tracking, and no required sequence.</li>
          <li><strong>Built for real work:</strong> Use it when you are preparing a meeting, reviewing a policy or service decision, or welcoming a colleague.</li>
          <li><strong>Grounded in service:</strong> {cfg.missionAnchor}</li>
        </ul>
      </section>

      <section aria-labelledby="handout-places">
        <h2 id="handout-places">Five places to try in your first two weeks</h2>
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
        <p>Scan the QR code below or open the link shared by your supervisor. Bookmark it for whenever a question comes up in your work.</p>
        <figure style={{ margin: "1rem 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cfg.qrSrc} width={140} height={140} alt={`QR code that opens ${cfg.unitName}`} />
          <figcaption>{cfg.unitName}</figcaption>
        </figure>
      </section>
    </article>
  );
}
