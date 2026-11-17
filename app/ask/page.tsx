import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <div className="shell">
    <p className="crumbs">Ask</p>
    <h1>Ask</h1>
    <p className="reading">Use Ask to work through a question, consider your options or identify a practical next step. Share the context that would help, such as the task or decision you are considering. Responses provide guidance and supporting sources where available, with room for follow-up questions. Check the sources for requirements that apply to your situation; general guidance is not a substitute for an official decision.</p>
    <p className="meta">If you selected a job family in <a href="/work">Your work</a>, Ask uses it as general context. Describe your own responsibilities when they matter; a family does not define your duties or authority.</p>
    <AskForm initialQuestion={q ?? ""} />
    {q ? <AutoAsk /> : null}
  </div>;
}
