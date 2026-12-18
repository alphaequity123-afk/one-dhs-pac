import Link from "next/link";
import { AssumptionCards } from "@/components/assumption-cards";

export function generateMetadata() {
  return { title: "Check your assumptions" };
}

export default function AssumptionsPage() {
  return <div className="shell planner-page">
    <p className="crumbs"><Link href="/minnesota-communities">Communities</Link></p>
    <header className="planner-head">
      <h1>Check your assumptions</h1>
      <p>We all bring assumptions to a conversation. As you read each example, choose the response closest to your first thought. You’ll see what else to consider and a question or action you could try.</p>
    </header>
    <AssumptionCards />
    <p className="assume-next">Ready to plan? <Link href="/minnesota-communities/prepare">Prepare for a conversation</Link></p>
  </div>;
}
