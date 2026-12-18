import { EngagementContext } from "@/components/engagement-context";
import Link from "next/link";
import { ConversationPlanner } from "@/components/conversation-planner";

export const metadata = { title: "Prepare for a conversation" };

/** Owner decision 2026-11-22: an interactive planner for conversations with communities. */
export default function PreparePage() {
  return <div className="shell planner-page">
    <p className="crumbs"><Link href="/minnesota-communities">Communities</Link></p>
    <header className="planner-head">
      <h1>Prepare for a conversation</h1>
      <p className="planner-lede">What would you like to learn from the people you’ll meet? Build a plan that includes questions to ask, ways to support participation and how you’ll follow up.</p>
    </header>
    <EngagementContext />
    <ConversationPlanner />
    <p className="assume-next">It may help to <Link href="/minnesota-communities/assumptions">check your assumptions</Link> before you settle on your questions.</p>
  </div>;
}
