import { SLIDE_COURSES, slideCoursePage } from "@/lib/courses/slides";

/**
 * The DHS Equity Analysis Toolkit course as narrated slides (owner, 2026-12-22), on both applications. The six-step
 * analysis tool and the cultural briefs stay at /learn/equity-toolkit, which sends its course addresses here.
 */
export const dynamic = "force-dynamic";
export const GET = () => slideCoursePage(SLIDE_COURSES.toolkit);
