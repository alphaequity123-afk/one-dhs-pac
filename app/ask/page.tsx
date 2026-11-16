import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <div className="shell">
    <p className="crumbs">Ask</p>
    <h1>Ask</h1>
    <p className="reading">Ask about a workplace or service-delivery question, and include the program or task when it matters. The response draws on this collection and links to supporting material. Examine those sources when the decision depends on a policy requirement, an exception, or the limits of the evidence.</p>
    <AskForm initialQuestion={q ?? ""} />
    {q ? <AutoAsk /> : null}
  </div>;
}
