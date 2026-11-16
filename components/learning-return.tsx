"use client";
import { usePathname } from "next/navigation";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { useLearningTrail, trailHref } from "./use-learning-trail";
const titles = Object.fromEntries(LEARNING_PATHS.map(path => [path.id, path.title]));
export function LearningReturn() {
  const trail = useLearningTrail(titles);
  const pathname = usePathname();
  if (!trail || pathname === "/learn") return null;
  return <aside className="shell learning-context" aria-label="Return to learning pathway"><a href={trailHref(trail)}>Back to learning pathway: {titles[trail.path]}</a></aside>;
}
