import "./learn.css";
import { currentUnit } from "@/lib/unit";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { DhsLearn, type Query } from "./dhs-learn";
import { DsdLearn } from "./dsd-learn";

/** Each application keeps its approved Learn landing (One DSD: 2026-11-22). The catalog behind both is shared. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const task = LEARNING_PATHS.find(p => p.id === params.task);
  const family = JOB_FAMILIES.find(f => f.id === params.family);
  return { title: task ? `${task.title} — Learn` : family ? `${family.title} — Learn` : "Learn" };
}
export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: { searchParams: Promise<Query> }) {
  return currentUnit().id === "dsd" ? DsdLearn({ searchParams }) : DhsLearn({ searchParams });
}
