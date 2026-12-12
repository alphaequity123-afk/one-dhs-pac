import Link from "next/link";
import "./consultative-styles.css";

export type HubStripLink = {
  label: string;
  href: string;
  note: string;
};

export type HubConsultativeStripProps = {
  eyebrow: string;
  title: string;
  guidance: string;
  actions: HubStripLink[];
  guardrailNote?: string;
};

/** "Put it to work" strip on hub pages, drawn with the live design: one raised satin panel, satin cards inside. */
export function HubConsultativeStrip({ eyebrow, title, guidance, actions, guardrailNote }: HubConsultativeStripProps) {
  return (
    <section aria-label={title} className="pac-consult-section pac-home-tracks-band">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{guidance}</p>
      <div className="pac-home-tracks-grid">
        {actions.map((item) => (
          <div key={item.href + item.label} className="pac-home-track-mini">
            <Link href={item.href}><strong>{item.label}</strong></Link>
            <p>{item.note}</p>
          </div>
        ))}
      </div>
      {guardrailNote ? <p>{guardrailNote}</p> : null}
    </section>
  );
}
