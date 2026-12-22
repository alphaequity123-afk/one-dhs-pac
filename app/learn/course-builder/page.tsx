import type { Metadata } from "next";
import { CourseBuilder } from "@/components/course-builder/builder";
import { courseMedia } from "@/lib/courses/builder/media";
import { DSD_PUBLIC_ADDRESS } from "@/lib/site-origins";

export const metadata: Metadata = { title: "Course builder" };

/** Where a course is written: outline, lessons, blocks, preview, checks and files (docs/COURSE-BUILDER.md). */
export default function CourseBuilderPage() {
  // The packages link to the application at its public address, as the command line's do (scripts/courses/export.ts).
  return <CourseBuilder media={courseMedia()} address={DSD_PUBLIC_ADDRESS} />;
}
