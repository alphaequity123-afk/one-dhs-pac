import { SLIDE_COURSES, slideCoursePage } from "@/lib/courses/slides";

/** Cultural Humility, the owner's narrated slide course (2026-12-22), on both applications. */
export const dynamic = "force-dynamic";
export const GET = () => slideCoursePage(SLIDE_COURSES.humility);
