import Link from "next/link";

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

export function HubConsultativeStrip({
  eyebrow,
  title,
  guidance,
  actions,
  guardrailNote,
}: HubConsultativeStripProps) {
  return (
    <section
      aria-label={title}
      style={{
        maxWidth: "1080px",
        margin: "2rem auto 2.5rem",
        background: "#f4f6f9",
        border: "1px solid #d5dee8",
        borderLeft: "4px solid #78be21",
        borderRadius: "6px",
        padding: "1.5rem 1.75rem",
        color: "#142230",
      }}
    >
      <p
        style={{
          margin: "0 0 0.35rem",
          fontSize: "0.85rem",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.03em",
          color: "#003865",
        }}
      >
        {eyebrow}
      </p>
      <h2 style={{ margin: "0 0 0.6rem", fontSize: "1.35rem", color: "#003865" }}>{title}</h2>
      <p style={{ margin: "0 0 1rem", maxWidth: "68ch", lineHeight: 1.55, color: "#243447" }}>
        {guidance}
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "0.85rem",
        }}
      >
        {actions.map((item) => (
          <div
            key={item.href + item.label}
            style={{
              background: "#ffffff",
              border: "1px solid #d5dee8",
              borderRadius: "6px",
              padding: "0.95rem 1.1rem",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div>
              <Link
                href={item.href}
                style={{ fontWeight: 700, color: "#003865", textDecoration: "underline" }}
              >
                {item.label}
              </Link>
              <p style={{ margin: "0.35rem 0 0", fontSize: "0.95rem", lineHeight: 1.5, color: "#334155" }}>
                {item.note}
              </p>
            </div>
          </div>
        ))}
      </div>
      {guardrailNote ? (
        <p style={{ margin: "1rem 0 0", fontSize: "0.9rem", lineHeight: 1.5, color: "#334155" }}>
          {guardrailNote}
        </p>
      ) : null}
    </section>
  );
}
