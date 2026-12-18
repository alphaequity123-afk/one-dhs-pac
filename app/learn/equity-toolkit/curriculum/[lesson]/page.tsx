import { CourseFlow } from "@/components/course-flow";
import { notFound } from "next/navigation";
import EquityDecisionsCurriculum from "@/components/equity-toolkit/everyday-decisions";
import { ResourceDownloads } from "@/components/resource-downloads";
import data from "@/data/equity-toolkit/everyday-decisions.json";
import type { Curriculum } from "@/lib/equity-toolkit/everyday-decisions";
import "@/components/equity-toolkit/equity-toolkit.css";

const curriculum = data as unknown as Curriculum;

export function generateStaticParams() { return curriculum.modules.map(module => ({ lesson: module.id })); }

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  return { title: curriculum.modules.find(module => module.id === lesson)?.title ?? "Equity in everyday decisions" };
}

/** One lesson of Equity in everyday decisions, moved from the original One DSD app on 2026-12-07. */
export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  const found = curriculum.modules.find(module => module.id === lesson);
  if (!found) notFound();
  const path = `/learn/equity-toolkit/curriculum/${lesson}`;
  return <CourseFlow key={lesson} title={found.title}><EquityDecisionsCurriculum lessonId={lesson} downloads={<ResourceDownloads slug={`equity-everyday-decisions-${lesson}`} title={found.title} noun="lesson" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />} /></CourseFlow>;
}
