import { notFound } from "next/navigation";
import Link from "next/link";
import { PageBand, splitLead } from "@/components/page-band";
import { ResourceDownloads } from "@/components/resource-downloads";
import { RiseCourseOverview, RiseLessonView } from "@/components/rise/rise-course";
import { riseCourseFile } from "@/lib/rise/store";
import { withoutGates } from "@/lib/rise/from-pack";
import type { RiseNavCourse } from "@/lib/rise/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rise course preview", robots: { index: false } };

/**
 * A preview of the Rise-style course view for development and review only. A production build answers "not found"
 * unless it is started with PAC_RISE_PREVIEW=1, which is for local browser checks and is never set on a deployment.
 * It shows one course from the prepared files (data/rise) without a database, with the same components the
 * /r/ pages use. `?format=reading` shows how the course would look if the owner recorded it as a reading.
 */
export default async function RisePreview({ params, searchParams }: { params: Promise<{ course: string; lesson?: string[] }>; searchParams: Promise<{ format?: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.PAC_RISE_PREVIEW !== "1") notFound();
  const { course: courseId, lesson } = await params;
  const asReading = (await searchParams).format === "reading";
  const file = riseCourseFile(`/courses/${courseId}`);
  if (!file) notFound();
  const query = asReading ? "?format=reading" : "";
  const base = `/dev/rise/${file.courseId}`;
  const nav: RiseNavCourse = { slug: `preview-${file.slug ?? file.courseId}${asReading ? "-reading" : ""}`, title: file.title, href: `${base}${query}`,
    lessons: file.lessons.map(item => ({ id: item.id, title: item.title, href: `${base}/${item.id}${query}`, minutes: item.minutes, tracked: !!item.bodySha256, summary: item.summary })) };
  const crumbs = <p className="crumbs"><Link href="/learn">Courses</Link>{lesson?.[0] ? <> › <Link href={nav.href}>{file.title}</Link></> : null}</p>;
  if (!lesson?.[0]) return <div className="shell">
    {crumbs}
    <PageBand title={file.title} lead="" />
    <div><span className="pill">Course</span></div>
    <ResourceDownloads slug={file.slug ?? file.courseId} title={file.title} noun="course" />
    <RiseCourseOverview course={nav} />
  </div>;
  const entry = file.lessons.find(item => item.id === lesson[0]);
  if (!entry?.bodySha256) notFound();
  const format = asReading ? "reading" : file.format;
  const intro = splitLead(entry.summary);
  return <div className="shell">
    {crumbs}
    <PageBand title={entry.title} lead={intro.lead}>{intro.rest ? <p className="reading">{intro.rest}</p> : null}</PageBand>
    <div><span className="pill">Lesson</span></div>
    <ResourceDownloads slug={entry.slug ?? entry.id} title={entry.title} noun="course" />
    <RiseLessonView key={entry.id} course={nav} lessonId={entry.id} blocks={format === "reading" ? withoutGates(entry.blocks) : entry.blocks} sources={file.sources} format={format} />
  </div>;
}
