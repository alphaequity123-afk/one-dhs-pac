import type { Metadata } from "next";
import { CourseBuilder } from "@/components/course-builder/builder";
import { courseMedia } from "@/lib/courses/builder/media";

export const metadata: Metadata = { title: "Course builder" };

/** Where a course is written: outline, lessons, blocks, preview and checks (docs/COURSE-BUILDER.md). */
export default function CourseBuilderPage() {
  return <CourseBuilder media={courseMedia()} />;
}
