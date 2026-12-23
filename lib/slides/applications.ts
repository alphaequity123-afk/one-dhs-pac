/**
 * The applications a slide course can be for. Each gives the words in the header of every published copy and the
 * public address the copy's links to the application open. The same two, with the same words, that a page course can
 * be for (lib/courses/engine/packages.ts); tests/slides-application.test.tsx holds the two lists equal.
 *
 * A course names its application in `application` (lib/slides/schema.ts). One that names none is for One DSD.
 *
 * Nothing here needs Node or a website. Imports here are relative, so scripts can load this file with Node as it is.
 */
import type { CourseSite } from "../../scripts/courses/package/page.ts";

export const APPLICATIONS = {
  dsd: { name: "One DSD", organization: "Disability Services Division", address: "https://dsd.peopleaccessculture.com" },
  dhs: { name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" },
} as const satisfies Record<string, CourseSite>;
export type Application = keyof typeof APPLICATIONS;

/** The application a course is for: the one it names, or One DSD when it names none. */
export const applicationOf = (course: { application?: Application }): Application => course.application ?? "dsd";

/**
 * Whose course a published copy says it is, and where its links to the application open: the application the caller
 * names, or else the course's own, or else One DSD.
 */
export const siteOf = (course: { application?: Application }, said?: Application): CourseSite => APPLICATIONS[said ?? applicationOf(course)];
