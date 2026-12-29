import review from "@/lib/learning/dsd-review.json";
import { BlackMinnesotans } from "@/components/black-minnesotans";
import { InPractice } from "@/components/in-practice";
import { BriefPractice } from "@/components/brief-practice";
import { WhereThisFits } from "@/components/where-this-fits";
import AgreementSlips from "@/components/agreement-slips";
import NewcomerConversations from "@/components/newcomer-conversations";
import { currentUnit } from "@/lib/unit";
import { PageBand, splitLead } from "@/components/page-band";
import { resourceReferences } from "@/lib/kb/resource-references";
import { ResourceSources } from "@/components/resource-sources";
import { EngagementContext } from "@/components/engagement-context";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { deepCourse } from "@/lib/leadership/deep";
import { developmentResourceHref } from "@/lib/kb/development-resources";
import { leadershipCourseHref } from "@/lib/kb/leadership-resources";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource, publishedChildren, publishedChildrenWithHash, publishedChildrenWithText } from "@/lib/kb/resources";
import { riseCourseFile } from "@/lib/rise/store";
import { riseCourseData, riseLessonData } from "@/lib/rise/page";
import { RiseCourseOverview, RiseLessonView } from "@/components/rise/rise-course";
import { currentOwner } from "@/lib/auth";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { MediaFailure } from "@/components/media-failure";
import { CoursePodcast } from "@/components/course-podcast";
import { LessonPractice } from "@/components/lesson-practice";
import { LessonVideo } from "@/components/lesson-video";
import { lessonVideo } from "@/lib/rise/videos";
import { findAddedCourse } from "@/lib/kb/added-courses";
import { AddedCourseView } from "@/components/added-course";
import { ResourceReading } from "@/components/resource-reading";
import { publishedSourceLinks } from "@/lib/kb/source-links";
import { resourceImage } from "@/lib/kb/resource-images";
import { trainingResourceHref } from "@/lib/kb/training-resources";
import { trainings } from "@/lib/trainings/catalog";
import { LearningContext } from "@/components/learning-context";
import { resourceAskHref } from "@/lib/learning/ask-links";
import { AppliedLearning } from "@/components/applied-learning";
import { PracticeMoment } from "@/components/practice-moment";
import { BriefIntroduction } from "@/components/brief-introduction";
import { COMMUNITY_PRACTICE_SKILL, practiceForSlug } from "@/lib/community-practice/practices";
import { ResourceDownloads } from "@/components/resource-downloads";
import { directorySummary, readableBody, sentenceCase, wholeSentences } from "@/lib/downloads/resource";
import { ReadingDepth } from "@/components/reading-depth";
import { readingVersions } from "@/lib/depth/versions";
import { withoutResearchNotes } from "@/lib/kb/research-notes";
import { withoutRetiredLabels } from "@/lib/kb/retired-labels";
import { hcbsPageHref } from "@/lib/hcbs/pages";
import { applicationHref } from "@/lib/ask/application-evidence";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!databaseConfigured()) return {};
  const resource = await getPublishedResource((await params).slug);
  return resource ? { title: resource.parent_title ? resource.title + " — " + resource.parent_title : resource.title, description: resource.summary.slice(0, 160) } : {};
}

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams?: Promise<{ path?: string; family?: string }> }) {
  const requestedSlug = (await params).slug;
  if (requestedSlug.startsWith("dsd-practice-")) { const { guides } = await import("@/lib/dsd-practice/guides"); const guide = guides.find(g => `dsd-practice-${g.id}` === requestedSlug); if(guide) permanentRedirect(`/practice/disability/${guide.id}`); }
  // The HCBS pages are pages of this application; Ask's and search's links to them land there.
  const hcbsPage = hcbsPageHref(requestedSlug);
  if (hcbsPage) permanentRedirect(hcbsPage);
  // Ask's passage about the application itself opens the page that explains taking part.
  const applicationPage = applicationHref(requestedSlug);
  if (applicationPage) permanentRedirect(applicationPage);
  // A research-based leadership course has its own page; Ask's links to it land there.
  const developmentHref = developmentResourceHref((await params).slug);
  if (developmentHref) permanentRedirect(developmentHref);
  const leadership = deepCourse((await params).slug);
  if (leadership) permanentRedirect(leadershipCourseHref(leadership.id));
  if (!databaseConfigured()) {
    if (currentUnit().id === "dsd") {
      const readings = (await import("@/data/reference-pages/dsd-course-excerpts.json")).default;
      if (Object.hasOwn(readings, requestedSlug)) {
        const entry = readings[requestedSlug as keyof typeof readings];
        const collection = /^(dc-l31-|dc-s94-)/.test(requestedSlug) ? "policy-data-decisions" : /^(di-|dc-s1|ipe-19-)/.test(requestedSlug) ? "disability-access" : /^dc-s2/.test(requestedSlug) ? "services-choice-system" : "culture-language";
        return <article className="shell">
          <a href={"/learn/collections/" + collection}>Back to the collection</a>
          <h1>{entry.title}</h1>
          <p className="reading">Reading notes. The full interactive course requires the catalog connection.</p>
          {entry.parts.map((text, index) => <p key={index} className="reading">{text}</p>)}
        </article>;
      }
    }
    return <Unavailable what="This resource" />;
  }
  const loaded = await getPublishedResource((await params).slug);
  if (!loaded) notFound();
  if(loaded.slug!==requestedSlug)permanentRedirect(`/r/${loaded.slug}`);
  // Owner decision 2026-11-22: community readings show community content only; researchers' notes are left out.
  const community = loaded.slug.startsWith("community-");
  // Owner rule 2026-11-18: retired leader-competency labels never show, even in text loaded before the rule.
  const labeled = { ...loaded, title: withoutRetiredLabels(loaded.title), body: withoutRetiredLabels(loaded.body), summary: withoutRetiredLabels(loaded.summary).replace(/^\s*[-*•]\s+/, "") };
  const resource = community ? { ...labeled, body: withoutResearchNotes(labeled.body), summary: withoutResearchNotes(labeled.summary) } : labeled;
  const context = await searchParams || {};
  const learningContext = context.path ? await LearningContext({ slug: resource.parent_slug || resource.slug, pathId: context.path, familyId: context.family }) : null;
  const sequenceQuery = context.path ? `?${new URLSearchParams({ path: context.path, ...(context.family ? { family: context.family } : {}) })}` : "";
  const [loadedChildren, owner] = await Promise.all([community ? publishedChildrenWithText(resource.id) : publishedChildren(resource.id), currentOwner()]);
  const children = loadedChildren.map(child => ({ ...child, title: withoutRetiredLabels(child.title), summary: community ? directorySummary("body" in child ? String(child.body) : undefined) ?? withoutResearchNotes(withoutRetiredLabels(child.summary)) : withoutRetiredLabels(child.summary) }));
  const paragraphs = readableBody(resource.body, resource.title, resource.summary).split(/\n{2,}/).filter(Boolean);
  // The summary is already visible above the reading area; omit only an exact opening duplicate.
  if (resource.summary && paragraphs[0]?.trim() === resource.summary.trim()) paragraphs.shift();
  const engagementContext = /community|co.design|engagement|consultation/i.test(resource.title + " " + resource.summary + " " + resource.body) ? <EngagementContext compact /> : null;
  const pills = <div>
    <span className="pill">{kindLabel(resource.kind)}</span>
    {resource.tier ? <span className={`pill ${resource.tier}`}>{tierLabel(resource.tier)}</span> : null}
    {resource.outcome_title ? <span className="pill">{resource.outcome_title}</span> : null}
    {resource.origin_unit === "dsd" ? <span className="pill">From the Disability Services Division</span> : null}
    {resource.audience.map(a => <span className="pill" key={a}>{a}</span>)}
  </div>;
  const trainingHref = trainingResourceHref(resource.legacy_id, trainings());
  const ownerLink = <>{resource.slug === "div-a11-white-supremacy-culture" ? <p><Link href="/learn/leadership/development/organizational-culture-dsd">Explore a DSD practice conversation</Link></p> : null}<p className="resource-ask"><Link href={resourceAskHref(resource, context.path, context.family)}>Ask about this resource</Link></p>{trainingHref ? <p><Link className="button" href={trainingHref}>Open the interactive training</Link></p> : null}{owner ? <p><Link className="button secondary" href={`/manage/${resource.id}`}>Edit or unpublish</Link></p> : null}</>;
  // Authored parts keep their own teaching, transcript and sources.
  // Word, Excel, PowerPoint and PDF copies plus sharing, on every course and resource (owner rule, 2026-11-10).
  const downloads = <ResourceDownloads slug={resource.slug} title={resource.title} noun={resource.kind === "course" || resource.kind === "lesson" ? "course" : "resource"} />;
  const applied = <AppliedLearning title={resource.title} slug={resource.slug} path={context.path} family={context.family} />;
  // A community course carries one worked situation, where one has been written (docs/APPLIED-PRACTICE-OPPORTUNITIES.md).
  const written = practiceForSlug(resource.slug);
  const practice = written ? <PracticeMoment moment={written} skill={COMMUNITY_PRACTICE_SKILL} /> : null;
  const added = findAddedCourse(resource.slug);
  if (added) return <AddedCourseView course={added.course} part={added.part} title={resource.title} summary={resource.summary} header={<>{engagementContext}{learningContext}{pills}{downloads}{ownerLink}</>} references={resourceReferences(resource, added.course.sources)} after={<>{practice}{applied}</>} />;
  const sourceLinks = await publishedSourceLinks(resource.body);
  // Catalog courses read as Rise-style lessons (owner direction 2026-12-20) while the published text is the text the
  // lesson blocks were checked against; an edited lesson, or one without blocks, keeps the reading view below.
  const dsd = currentUnit().id==="dsd";
  const decision = dsd && review.find(x=>x.slug===(resource.parent_slug||resource.slug));
  const modules = dsd ? review.filter(x=>x.target===resource.slug && x.action==="Consolidate") : [];
  const riseFile = !(decision && decision.action==="Read only") && !community && (resource.kind === "course" || resource.kind === "lesson") ? riseCourseFile(resource.legacy_href) : null;
  const riseParent = resource.kind === "lesson" ? resource.parent_id : resource.id;
  // If the lesson list cannot be read, the page stays in the reading view rather than failing.
  const riseLessons = riseFile && riseParent ? await publishedChildrenWithHash(riseParent).catch(() => []) : [];
  const wholeSummaries = riseLessons.map(lesson => ({ ...lesson, title: withoutRetiredLabels(lesson.title), summary: wholeSentences(withoutRetiredLabels(lesson.summary).replace(/^\s*[-*•]\s+/, "")) }));
  const riseCourse = resource.kind === "course" ? riseCourseData(riseFile, resource, wholeSummaries, sequenceQuery) : null;
  const riseLesson = resource.kind === "lesson" ? riseLessonData(riseFile, resource, wholeSummaries, sequenceQuery) : null;
  const video = resource.kind === "lesson" ? lessonVideo(resource.legacy_href) : null;
  const hero = resourceImage(resource.legacy_href);
  const intro = splitLead(resource.summary);
  // Long readings open in a Brief made of their own sentences, with Working (very long readings) and Full a click away.
  const versions = readingVersions(resource.slug, resource.body);
  // Exported readings with no paragraph breaks show their Brief and Working versions in paragraphs too (owner, 2026-12-01).
  const shaped = (text: string) => readableBody(text, resource.title, resource.summary);
  const part = (text: string) => { const list = shaped(text).split(/\n{2,}/).filter(Boolean); if (resource.summary && list[0]?.trim() === resource.summary.trim()) list.shift(); return list; };
  const depthReading = versions ? <ReadingDepth initial={resource.slug === "community-african-american" ? "full" : "brief"} choices={[
    { id: "brief", label: "Brief", words: versions.brief.words, reading: <ResourceReading paragraphs={part(versions.brief.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
    ...(versions.working ? [{ id: "working" as const, label: "Working", words: versions.working.words, reading: <ResourceReading paragraphs={part(versions.working.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> }] : []),
    { id: "full", label: "Full", words: versions.words, reading: <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
  ]} /> : null;
  if (resource.slug === "community-african-american") {
    const groups = new Map<string, typeof children>();
    for (const child of children) {
      const label = sentenceCase(child.title);
      const items = groups.get(label) ?? [];
      items.push(child);
      groups.set(label, items);
    }
    return <div className="shell">
      <p className="crumbs"><Link href="/library?collection=minnesota-communities">Minnesota Communities</Link></p>
      <h1>{resource.title}</h1>
      <BriefIntroduction slug={resource.slug} title={resource.title} />
      {learningContext}
      <BlackMinnesotans />
      <details className="transcript">
        <summary id="full-brief">Full brief and sources</summary>
        {engagementContext}
        <ResourceSources references={resourceReferences(resource)} />
        {resource.summary && <p>{resource.summary}</p>}
        <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>
      </details>
      <details className="transcript">
        <summary id="related-readings">Related readings ({children.length})</summary>
        {Array.from(groups, ([label,items]) => <details key={label}>
          <summary>{label} ({items.length})</summary>
          <ul>{items.map((item,i) => <li key={item.slug}>
            <Link href={`/r/${item.slug}${sequenceQuery}`}>{label}{items.length > 1 ? " · " + (i+1) : ""}</Link>
            <p>{wholeSentences(item.summary.replace(/^\s*[-*•]\s+/, ""))}</p>
          </li>)}</ul>
        </details>)}
      </details>
      <details className="transcript">
        <summary>Downloads and other tools</summary>
        {downloads}{ownerLink}{pills}{practice}{applied}
      </details>
      <WhereThisFits place="community-brief" />
    </div>;
  }
  return <div className="shell">
    <p className="crumbs">
      {resource.collection_id ? <Link href={resource.collection_id === "courses" ? "/learn" : `/library?collection=${resource.collection_id}`}>{resource.collection_title}</Link> : null}
      {resource.parent_slug ? <> › <Link href={`/r/${resource.parent_slug}${sequenceQuery}`}>{resource.parent_title}</Link></> : null}
    </p>
    <PageBand title={resource.title} lead={intro.lead.trim() === resource.title.trim() ? "" : intro.lead} image={hero?.src ?? null}>{intro.rest ? <p className="reading">{intro.rest}</p> : null}</PageBand>
    {!dsd && resource.kind === "course" ? <CoursePodcast slug={resource.slug} title={resource.title} /> : null}
    {resource.slug === "dc-t23-writing-a-team-agreement" && <AgreementSlips unit={currentUnit().id} />}
    {resource.slug === "dc-t14-welcoming-new-team-members" && <NewcomerConversations unit={currentUnit().id} />}
    {resource.parent_slug === "dc-t14-welcoming-new-team-members" && <p><Link href={`/r/dc-t14-welcoming-new-team-members${sequenceQuery}#newcomer-conversations`}>Use the newcomer conversations guide</Link></p>}
    {community && !resource.parent_slug ? <BriefIntroduction slug={resource.slug} title={resource.title} /> : null}
    {engagementContext}
    {learningContext}
    {pills}
    {downloads}
    {ownerLink}
    {/* The practice recording the older lesson player offered (one-codebase step 4: old lesson addresses open this page). */}
    {resource.slug === 'stay-and-exit-interviews--practice-conversation' ? <figure><figcaption>Listen to the practice opening</figcaption><MediaFailure message="This recording could not be loaded. Its words are on this page."><audio controls preload="none" src="/audio/learning-examples/stay-opening.wav?v=1ba79dbcfc0c" aria-label="The practice opening">Your browser cannot play this recording.</audio></MediaFailure></figure> : null}
    {resource.legacy_id?.startsWith('manual-companion:') ? <p><Link href={`/practice/manual-companion?section=manual&page=${encodeURIComponent(resource.legacy_id.slice('manual-companion:'.length))}`}>Open this job aid in the Practice Companion</Link></p> : null}
    <ResourceSources references={resourceReferences(resource)} />
    {resource.kind === "lesson" && video ? <LessonVideo video={video} title={resource.title} /> : null}
    {riseLesson ? <RiseLessonView key={resource.slug} course={riseLesson.nav} lessonId={riseLesson.lessonId} blocks={riseLesson.blocks} sources={riseLesson.sources} links={sourceLinks} format={riseLesson.format} /> : null}
    {resource.kind === "lesson" ? <LessonPractice legacyHref={resource.legacy_href} /> : null}
    {community ? <BriefPractice slug={resource.parent_slug?.startsWith("community-") ? resource.parent_slug : resource.slug} title={resource.title} />
      : resource.kind === "course" || resource.kind === "lesson"
        ? <InPractice key={resource.slug} subject={resource.title} context={resource.parent_title ?? resource.slug} objective={resource.summary} objectiveShown={!intro.rest} />
        : null}
    {decision && (decision.target ? <p className="note">{decision.action==="Archive"?"Archived course. Current course":"Part of"} <Link href={"/r/"+decision.target}>{decision.name}</Link></p> : <p className="meta">Supporting reading</p>)}
    {modules.length>0 && <details className="transcript"><summary>Related modules ({modules.length})</summary><ul>{modules.map(m=><li key={m.slug}><Link href={"/r/"+m.slug}>{m.title}</Link></li>)}</ul></details>}
    {riseCourse ? <RiseCourseOverview course={riseCourse} /> : children.length ? <>
      <h2>{resource.kind === "course" ? "Lessons" : "In this resource"}</h2>
      <ol className="list" style={{ listStyle: "decimal", paddingLeft: "2.75rem" }}>{children.map(child => <li key={child.slug}><Link href={`/r/${child.slug}${sequenceQuery}`}><strong>{sentenceCase(child.title)}</strong></Link><p>{wholeSentences(child.summary.replace(/^\s*[-*•]\s+/, ""))}</p></li>)}</ol>
    </> : null}
    {riseLesson ? null : paragraphs.length && resource.body.trim() !== resource.summary.trim() ? children.length ? <details className="transcript resource-context" open={Boolean(depthReading)}>
      <summary>{resource.kind === "course" ? "Read the course overview and context" : "Read the full resource and context"}</summary>
      {/* A reading with a Brief opens on it here too, so the short version is in view under the list of parts. */}
      <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>
    </details> : <div className="reading resource-body" style={{ marginTop: "1.25rem" }}>{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div> : null}
    {practice}
    {applied}
    {community ? <WhereThisFits place="community-brief" /> : null}
  </div>;
}
