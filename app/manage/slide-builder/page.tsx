import type { Metadata } from "next";
import { CourseList } from "@/components/slide-builder/course-list";
import { Unavailable } from "@/components/unavailable";
import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { listed } from "@/lib/slides/server/courses";
import { ownerPage } from "@/lib/slides/server/guard";
import { listCourses } from "@/lib/slides/server/store";
import "./slide-builder.css";

/** The owner's slide courses. One DSD only, owner only, and in no menu (docs/SLIDE-BUILDER.md). */
export const metadata: Metadata = { title: WORDS.product, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SlideBuilderPage() {
  await ownerPage();
  if (!databaseConfigured()) return <Unavailable what={WORDS.product} />;
  const rows = await listCourses();
  return <div className="shell">
    <CourseList initialCourses={rows.filter(row => !row.deleted_at).map(listed)} initialDeleted={rows.filter(row => row.deleted_at).map(listed)} />
  </div>;
}
