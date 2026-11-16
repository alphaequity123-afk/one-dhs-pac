import Link from "next/link";
import { LEARNING_PATHS, learningHref, practiceHref } from "@/lib/learning/paths";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { pathwayCourses } from "@/lib/learning/catalog";

export async function LearningContext({ slug, pathId, familyId }: { slug: string; pathId?: string; familyId?: string }) {
  const path = LEARNING_PATHS.find(p => p.id === pathId && p.steps.some(s => s.slug === slug));
  if (!path) return null;
  const family = JOB_FAMILIES.find(f => f.id === familyId)?.id;
  const index = path.steps.findIndex(s => s.slug === slug);
  const available = await pathwayCourses(path.steps.map(s => s.slug));
  const next = path.steps[index + 1];
  const previous = path.steps[index - 1];
  const href = (id: string) => `/r/${id}?path=${path.id}${family ? `&family=${family}` : ""}`;
  return <aside className="learning-context" aria-label="Learning pathway">
    <p><Link href={learningHref({ task: path.id, family })}>{path.title}</Link></p>
    <p>Course {index + 1} of {path.steps.length} · {path.steps[index].purpose}</p>
    <nav aria-label="Learning sequence steps">
      {previous && available.some(c => c.slug === previous.slug) ? <Link href={href(previous.slug)}>Previous course</Link> : null}
      {next && available.some(c => c.slug === next.slug) ? <Link href={href(next.slug)}>Next: {available.find(c => c.slug === next.slug)?.title}</Link> : !next ? <a href={practiceHref(path, family)}>Apply: {path.practice.title}</a> : <Link href={learningHref({ task: path.id, family })}>Return to the pathway</Link>}
    </nav>
  </aside>;
}
