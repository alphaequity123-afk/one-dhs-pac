import Link from "next/link";
import type { WorkPacketId } from "@/lib/consultative/work-packets";
import "./consultative-styles.css";

function suggestPacketId(title: string, summary?: string): WorkPacketId {
  const text = `${title} ${summary ?? ""}`.toLowerCase();
  if (/notice|letter|plain language|translat|interpreter|language access|form/.test(text)) {
    return "plain-language-notice";
  }
  if (/meeting|access|caption|asl|accommodation|hybrid/.test(text)) {
    return "meeting-access";
  }
  if (/community|listening|co-design|engagement|partner|tribal/.test(text)) {
    return "community-listening";
  }
  if (/legislat|bill|statute|amendment|fiscal/.test(text)) {
    return "legislative-bill-analysis";
  }
  if (/policy|waiver|equity analysis|rule|budget|rate|contract/.test(text)) {
    return "policy-walkthrough";
  }
  if (/conflict|conversation|feedback|microaggression|repair|trust|stay|exit/.test(text)) {
    return "hard-conversation";
  }
  return "learning-lab-kit";
}

export function WorkPacketDrawer({
  sourceTitle,
  sourceSummary,
  suggestedPacket,
}: {
  sourceTitle: string;
  sourceSummary?: string;
  suggestedPacket?: WorkPacketId;
}) {
  const packetId = suggestedPacket ?? suggestPacketId(sourceTitle, sourceSummary);
  const packetHref = `/work-packets?packet=${encodeURIComponent(packetId)}&context=${encodeURIComponent(sourceTitle)}`;
  const askQuestion = `How can I apply "${sourceTitle}" to a real decision, conversation, or service barrier in my work without overstepping my role?`;
  const askHref = `/ask?q=${encodeURIComponent(askQuestion)}`;

  return (
    <details className="pac-drawer">
      <summary>Turn this into a working draft for your team</summary>
      <div style={{ marginTop: "0.75rem" }}>
        <p style={{ marginTop: 0 }}>
          Carry one practical piece of this into your work: a ready-to-use draft, or a conversation with Ask.
        </p>
                <div className="pac-btn-row">
          <Link className="pac-btn-primary" href={packetHref}>
            Build a working draft
          </Link>
          <Link className="pac-btn-secondary" href={askHref}>
            Talk through a situation in Ask
          </Link>
        </div>
      </div>
    </details>
  );
}
