import Link from "next/link";
import { PlainLanguageRewrite } from "@/components/plain-language-rewrite";
import { rewriteItems } from "@/lib/practice/plain-language";
import { currentUnit } from "@/lib/unit";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return { title: "Rewrite it in plain language" };
}

export default function PlainLanguagePage() {
  const unit = currentUnit();
  return <div className="shell planner-page">
    <p className="crumbs">{unit.id === "dsd" ? <Link href="/practice/disability">Practice</Link> : <Link href="/learn">Learn</Link>}</p>
    <header className="planner-head">
      <h1>Rewrite it in plain language</h1>
      <p className="planner-lede">Imagine opening this notice and wondering what to do next. Try rewriting a sentence, then compare your wording with another way to say it.</p>
    </header>
    <PlainLanguageRewrite items={rewriteItems(unit.id)} />
  </div>;
}
