import data from "../../data/slide-courses.json" with { type: "json" };

/** A slide course both applications offer (docs/slide-courses/). The list is written by scripts/slides/list.mjs. */
export type ListedSlideCourse = { slug: string; title: string; summary: string; lessons: number; slides: number; minutes?: number };

export const SLIDE_COURSES: readonly ListedSlideCourse[] = (data as { courses: ListedSlideCourse[] }).courses;
export const slideCoursePath = (slug: string) => `/learn/slides/${slug}`;
