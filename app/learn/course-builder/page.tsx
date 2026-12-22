import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseBuilder } from "@/components/course-builder/builder";
import { courseMedia } from "@/lib/courses/builder/media";
import { DSD_PUBLIC_ADDRESS } from "@/lib/site-origins";
import { currentUnit } from "@/lib/unit";

export const metadata: Metadata = { title: "Course builder" };

/**
 * Where a course is written: outline, lessons, blocks, preview, checks and files (docs/COURSE-BUILDER.md). The builder
 * is One DSD's: what it publishes carries the One DSD header, so on One DHS the address has no page.
 */
export default function CourseBuilderPage() {
  if (currentUnit().id !== "dsd") notFound();
  // The packages link to the application at its public address, as the command line's do (scripts/courses/export.ts).
  return <CourseBuilder media={courseMedia()} address={DSD_PUBLIC_ADDRESS} />;
}
