import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource, publishedChildren } from "@/lib/kb/resources";
import { currentOwner } from "@/lib/auth";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { findAddedCourse } from "@/lib/kb/added-courses";
import { AddedCourseView } from "@/components/added-course";
import { ResourceReading, SECTION_LABELS } from "@/components/resource-reading";
import { publishedSourceLinks } from "@/lib/kb/source-links";
import { DEPTHS, DEPTH_COOKIE, briefsFor, parseDepth, readingDepths, type Depth } from "@/lib/depth/depths";
import { readingSections, shouldPage } from "@/lib/depth/sections";
import { DepthSwitch } from "@/components/depth-switch";

export const dynamic = "force-dynamic";

/** Lessons shown before "Show all": enough to start, short enough to take in at once. */
const LESSONS_SHOWN = 6;
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!databaseConfigured()) return {};
  const resource = await getPublishedResource((await params).slug);
  return resource ? { title: resource.title, description: resource.summary.slice(0, 160) } : {};
}

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ depth?: string; part?: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="This resource" />;
  const resource = await getPublishedResource((await params).slug);
  if (!resource) notFound();
  const query = await searchParams;
  const [children, owner, depths, jar] = await Promise.all([publishedChildren(resource.id), currentOwner(), readingDepths(resource), cookies()]);
  const ownerLink = owner ? <p><Link className="button secondary" href={`/manage/${resource.id}`}>Edit or unpublish</Link></p> : null;
  const facts = [kindLabel(resource.kind), resource.tier ? tierLabel(resource.tier) : "", resource.outcome_title ?? "", ...resource.audience, resource.origin_unit === "dsd" ? "From the Disability Services Division" : ""].filter(Boolean).join(" · ");

  // A course written after the export has its own layout: video under the title, key points, transcript and sources.
  const added = findAddedCourse(resource.slug);
  if (added) return <AddedCourseView course={added.course} part={added.part} title={resource.title} summary={resource.summary} header={<><p className="meta">{facts}</p>{ownerLink}</>} />;

  const paragraphs = resource.body.split(/\n{2,}/).filter(Boolean);
  // The summary already opens the page; omit only an exact opening duplicate.
  if (resource.summary && paragraphs[0]?.trim() === resource.summary.trim()) paragraphs.shift();
  const hasBody = paragraphs.length > 0 && resource.body.trim() !== resource.summary.trim();
  const bodyWords = words(resource.body);
  // A short reading is shown whole: there is nothing to shorten.
  const layered = hasBody && bodyWords >= 150;
  const brief = depths?.brief || resource.summary;
  const working = depths?.working || "";
  const asked = parseDepth(query.depth) ?? parseDepth(jar.get(DEPTH_COOKIE)?.value) ?? "brief";
  // Working exists only for longer readings; without one, the Full text is the next step after the Brief.
  const depth: Depth = !layered ? "full" : asked === "working" && !working ? (parseDepth(query.depth) ? "full" : "brief") : asked;
  const href = (to: Depth, part?: string) => `/r/${resource.slug}?depth=${to}${part ? `&part=${part}` : ""}`;
  const choices = DEPTHS.filter(choice => choice.id !== "working" || working).map(choice => ({ ...choice, href: href(choice.id) }));

  const sections = readingSections(paragraphs, paragraph => SECTION_LABELS.has(paragraph));
  const paged = depth === "full" && shouldPage(sections) && query.part !== "all";
  const partNumber = paged ? Math.min(sections.length, Math.max(1, Number.parseInt(query.part ?? "1", 10) || 1)) : 0;
  const sourceLinks = depth === "full" && hasBody ? await publishedSourceLinks(resource.body) : {};
  const lessonBriefs = children.length ? await briefsFor(children.slice(0, 60).map(child => child.slug)) : new Map<string, string>();
  const lessonLine = (child: { slug: string; summary: string }) => (lessonBriefs.get(child.slug) ?? child.summary).split(/(?<=[.!?])\s+/)[0]?.slice(0, 180) ?? "";
  const lessonItem = (child: { slug: string; title: string; summary: string }) => <li key={child.slug}><Link href={`/r/${child.slug}`}><strong>{child.title}</strong></Link><p>{lessonLine(child)}</p></li>;

  return <div className="shell">
    <p className="crumbs">
      {resource.collection_id ? <Link href={resource.collection_id === "courses" ? "/learn" : `/library?collection=${resource.collection_id}`}>{resource.collection_title}</Link> : null}
      {resource.parent_slug ? <> › <Link href={`/r/${resource.parent_slug}`}>{resource.parent_title}</Link></> : null}
    </p>
    <h1>{resource.title}</h1>
    {facts ? <p className="meta reading-facts">{facts}</p> : null}
    {ownerLink}
    {layered ? <DepthSwitch choices={choices} current={depth} cookie={DEPTH_COOKIE} /> : null}

    {depth === "brief" ? <div className="reading depth-brief">
      {brief.split(/\n{2,}/).filter(Boolean).map((paragraph, index) => <p key={index} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>)}
    </div> : null}

    {depth === "working" ? <div className="reading depth-working">
      {working.split(/\n{2,}/).filter(Boolean).map((paragraph, index) => <p key={index} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>)}
    </div> : null}

    {depth === "full" && resource.summary && (!layered || !hasBody) ? <p className="reading lede-text">{resource.summary}</p> : null}

    {children.length && depth !== "full" ? <>
      <h2>{resource.kind === "course" ? "Lessons" : "In this resource"}</h2>
      <ol className="list lessons">{children.slice(0, LESSONS_SHOWN).map(lessonItem)}</ol>
      {children.length > LESSONS_SHOWN ? <details className="show-all">
        <summary>Show all {children.length}</summary>
        <ol className="list lessons" start={LESSONS_SHOWN + 1}>{children.slice(LESSONS_SHOWN).map(lessonItem)}</ol>
      </details> : null}
    </> : null}

    {depth === "full" && hasBody ? paged ? <>
      <nav className="reading-parts" aria-label="Sections of this reading">
        <ol>{sections.map((section, index) => <li key={index}><Link href={href("full", String(index + 1))} scroll={false} aria-current={index + 1 === partNumber ? "page" : undefined}>{section.heading ?? "Overview"}</Link></li>)}</ol>
      </nav>
      <div className="reading resource-body" id="reading">
        {sections[partNumber - 1].heading ? <h2>{sections[partNumber - 1].heading}</h2> : null}
        <ResourceReading paragraphs={sections[partNumber - 1].paragraphs} internalLinks={sourceLinks} />
      </div>
      <nav className="reading-pager" aria-label="Previous and next section">
        {partNumber > 1 ? <Link className="button secondary" href={href("full", String(partNumber - 1))}>Previous</Link> : <span />}
        <span className="meta">{partNumber} of {sections.length}</span>
        {partNumber < sections.length ? <Link className="button" href={href("full", String(partNumber + 1))}>Next</Link> : <span />}
      </nav>
      <p className="meta"><Link href={href("full", "all")}>Show the whole text on one page</Link></p>
    </> : <div className="reading resource-body" id="reading"><ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} /></div> : null}

    {children.length && depth === "full" ? <>
      <h2>{resource.kind === "course" ? "Lessons" : "In this resource"}</h2>
      <ol className="list lessons">{children.map(lessonItem)}</ol>
    </> : null}

    {layered && depth !== "full" ? <p className="read-more">
      {depth === "brief" && working ? <><Link href={href("working")}>Read the working version</Link> · </> : null}
      <Link href={href("full")}>Read the full text</Link>
    </p> : null}
    {depth === "full" && resource.source_url ? <p className="meta">Original source: <a href={resource.source_url} rel="noreferrer">{resource.source_name || resource.source_url}</a></p> : null}
  </div>;
}
