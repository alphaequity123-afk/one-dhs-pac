import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SlideEditor } from "@/components/slide-builder/editor";
import { Unavailable } from "@/components/unavailable";
import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { draftFile } from "@/lib/slides/server/courses";
import { ownerPage } from "@/lib/slides/server/guard";
import { readCourse } from "@/lib/slides/server/store";
import { uploadsConfigured } from "@/lib/slides/server/uploads";
import "../slide-builder.css";

/** The Slide builder's editor for one course. One DSD only, owner only, and in no menu. */
export const metadata: Metadata = { title: WORDS.product, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SlideEditorPage({ params }: { params: Promise<{ courseId: string }> }) {
  await ownerPage();
  if (!databaseConfigured()) return <Unavailable what={WORDS.product} />;
  const { courseId } = await params;
  const found = await readCourse(courseId);
  if (!found) notFound();
  const file = draftFile(found.draft);
  if (!file.ok) {
    return <div className="shell"><h1>{WORDS.product}</h1><p>{WORDS.list.unreadable}</p><ul>{file.problems.slice(0, 10).map(problem => <li key={problem}>{problem}</li>)}</ul></div>;
  }
  return <SlideEditor courseId={found.row.id} initialFile={file.text} initialRevision={found.row.revision} uploads={uploadsConfigured()} />;
}
