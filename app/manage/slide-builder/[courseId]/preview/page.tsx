import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Unavailable } from "@/components/unavailable";
import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides } from "@/lib/slides/draft";
import { draftFile } from "@/lib/slides/server/courses";
import { ownerPage } from "@/lib/slides/server/guard";
import { readCourse } from "@/lib/slides/server/store";
import "@/components/slide-builder/slide-builder.css";
import { WebSlidePreview } from "../../web";

/** The owner's preview of a course: the learner player with the saved draft, at a chosen size, slide and view. */
export const metadata: Metadata = { title: WORDS.product, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SlidePreviewPage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ slide?: string | string[] }> }) {
  await ownerPage();
  if (!databaseConfigured()) return <Unavailable what={WORDS.product} />;
  const { courseId } = await params;
  const found = await readCourse(courseId);
  if (!found) notFound();
  const file = draftFile(found.draft);
  if (!file.ok) notFound();
  const slides = allSlides(file.course).map(slide => ({ id: slide.id, title: slide.title }));
  const asked = (await searchParams).slide;
  const start = typeof asked === "string" && slides.some(slide => slide.id === asked) ? asked : slides[0].id;
  return <WebSlidePreview course={{ id: found.row.id, title: file.course.title, slides }} start={start} />;
}
