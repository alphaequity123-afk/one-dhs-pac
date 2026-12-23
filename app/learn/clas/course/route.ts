import { SLIDE_COURSES, slideCoursePage } from "@/lib/courses/slides";

/** National CLAS Standards, the owner's narrated slide course, on both applications. */
export const dynamic = "force-dynamic";
export const GET = () => slideCoursePage(SLIDE_COURSES.clas);
