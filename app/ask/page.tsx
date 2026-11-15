import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <div className="shell">
    <p className="crumbs">Ask</p>
    <h1>Ask</h1>
    <p className="reading">Ask about your work. Name the program or task when it matters.</p>
    <AskForm initialQuestion={q ?? ""} />
    {q ? <AutoAsk /> : null}
  </div>;
}
