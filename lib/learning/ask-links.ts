import { LEARNING_PATHS } from "@/lib/learning/paths";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";

/** Carry a published resource title and safe return context into Ask. */
export function resourceAskHref(resource: { slug: string; title: string }, path?: string, family?: string) {
  const query = new URLSearchParams({ resource: resource.slug });
  if (path && LEARNING_PATHS.some(item => item.id === path)) query.set("learningPath", path);
  if (family && JOB_FAMILIES.some(item => item.id === family)) query.set("learningFamily", family);
  return `/ask?${query.toString()}`;
}
