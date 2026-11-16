import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <div className="shell">
    <p className="crumbs">Ask</p>
    <h1>Ask</h1>
    <p className="reading">Explore a question about your work, a service or a decision you’re considering. Describe the relevant responsibility or program so Ask can connect your question with useful guidance and perspectives from this collection.</p>
    <p className="reading">Ask uses the resources on this site and includes links you can explore. For decisions involving policy or formal responsibilities, check those sources and the requirements that apply to your situation.</p>
    <AskForm initialQuestion={q ?? ""} />
    {q ? <AutoAsk /> : null}
  </div>;
}
