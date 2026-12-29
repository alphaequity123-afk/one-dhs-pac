import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBand } from "@/components/page-band";
import { RiseLessonView } from "@/components/rise/rise-course";
import { WALKTHROUGH_PATH, walkthrough, walkthroughLinks, walkthroughNav, walkthroughStop, walkthroughStops } from "@/lib/program/walkthrough";
import { unitId } from "@/lib/unit";
import "../../program-introduction.css";

type Props = { params: Promise<{ stop: string }> };

export function generateStaticParams() {
  return walkthroughStops.map(stop => ({ stop: stop.id }));
}

export async function generateMetadata({ params }: Props) {
  const stop = walkthroughStop((await params).stop);
  return stop ? { title: `${stop.title} · ${walkthrough.title}`, description: stop.summary } : { title: walkthrough.title };
}

/** One stop of the walk through the program, as a lesson in the Rise view. */
export default async function WalkthroughStopPage({ params }: Props) {
  if (unitId() !== "dsd") notFound();
  const stop = walkthroughStop((await params).stop);
  if (!stop) notFound();
  return <div className="shell introduction-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › <Link href="/program-introduction">An introduction to the program</Link> › <Link href={WALKTHROUGH_PATH}>{walkthrough.title}</Link> › {stop.title}</nav>
    <PageBand title={stop.title} lead={stop.summary} />
    <RiseLessonView key={stop.id} course={walkthroughNav} lessonId={stop.id} blocks={stop.blocks} links={walkthroughLinks(stop.blocks)} format="interactive" />
  </div>;
}
