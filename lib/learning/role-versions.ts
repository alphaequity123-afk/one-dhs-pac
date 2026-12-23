import { TRAININGS } from "../trainings/catalog.generated";

/**
 * Cultural Humility, Assertive Communication and Psychological Safety each have an all staff version and a version for
 * ten job families. Every version keeps its own Library page and address. The course list shows each training once.
 */
const EVERYONE = "all-staff";
const versionSlug = (training: string, version: string) => `training-${training}-${version}`;

/** The versions written for one job family, which the full course list leaves to the training's own page. */
export const roleVersionSlugs = (): string[] =>
  TRAININGS.flatMap(t => t.simulations.filter(s => s.version !== EVERYONE).map(s => versionSlug(t.id, s.version)));

/** The one row that stands for a training in the full course list, or undefined for any other course. */
export function trainingRow(slug: string): { title: string; href: string; roles: number } | undefined {
  const training = TRAININGS.find(t => versionSlug(t.id, EVERYONE) === slug);
  return training && { title: training.title, href: `/trainings/${training.id}`, roles: training.simulations.length - 1 };
}
