import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { EngagementContext } from "@/components/engagement-context";
import Link from "next/link";
import { ConversationPlanner } from "@/components/conversation-planner";

export const metadata = { title: "Prepare for a conversation" };

/** Owner decision 2026-11-22: an interactive planner for conversations with communities. */
export default function PreparePage() {
  return <div className="shell planner-page">
    <p className="crumbs"><Link href="/minnesota-communities">Communities</Link></p>
    <header className="planner-head">
      <p className="eyebrow">Try it</p>
      <h1>Prepare for a conversation</h1>
      <p className="planner-lede">Good conversations with communities start before anyone sits down. Answer three short questions and get a plan you can bring with you: what to do beforehand, respectful questions to ask, the access and language arrangements to make, and how to follow through.</p>
    </header>
    <EngagementContext />
    <ConversationPlanner />
    <p className="assume-next">Before you go, <Link href="/minnesota-communities/assumptions">check your assumptions</Link>: twelve that often come up, and what tends to be true instead.</p>
      <HubConsultativeStrip
      eyebrow="Community preparation in practice"
      title="Turn community context into respectful questions and real follow-through"
      guidance="A community brief prepares better questions—it never predicts the person in front of you. Pair your preparation with a five-minute encounter sheet or an auditable listening and report-back plan."
      actions={[
        { label: "Intercultural Encounter Prep Sheet", href: "/work-packets?packet=intercultural-encounter", note: "Check assumptions, power dynamics, interpreter pacing, and clarifying questions before walking in." },
        { label: "Community Listening & Report-Back Plan", href: "/work-packets?packet=community-listening", note: "Set clear influence boundaries and a 30-day 'you said / what changed' loop before inviting input." },
        { label: "Practice Community & Language Scenarios", href: "/practice-tracks#scenarios", note: "Test realistic Minnesota human services moments with zero scores or tracking." },
      ]}
      guardrailNote="For Tribal Nation consultation or sovereignty context, route directly through the ADSA Tribal Collective and the DHS Office of Indian Policy."
    />
</div>;
}
