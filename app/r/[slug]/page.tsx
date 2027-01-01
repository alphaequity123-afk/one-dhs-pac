import { withoutSourceDates } from "@/lib/source-dates";
import { operationsHref } from "@/lib/olmstead/href";
import { courseSlugs, planPdf } from "@/lib/olmstead/connections";
import { CommunityContributions, DisabilityConversation } from "@/components/brief-conversation";
import { BriefHero } from "@/components/brief-hero";
import briefLayout from "@/components/community-lesson.module.css";
import { BriefGoals, BriefIntroduction } from "@/components/brief-introduction";
import { CommunityLesson } from "@/components/community-life";
import { toolkitHome, toolkitSlug } from "@/lib/equity-toolkit/decision-guide";
import { QuickPractice } from "@/components/focused-learning";
import { practiceFor } from "@/lib/learning/focus";
import { CourseLocation, RelatedLearning } from "@/components/catalog-choices";
import { courseDecision } from "@/lib/learning/course-organization";
import { InPractice } from "@/components/in-practice";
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
import { resourceTeaching } from "@/lib/learning/teaching";
import { TeachingNote } from "@/components/teaching-note";
import { AppliedLearning } from "@/components/applied-learning";
import { PracticeMoment } from "@/components/practice-moment";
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

/** The community briefs index has a different address on each site. */
const briefsIndex = () => currentUnit().id === "dsd" ? "/minnesota-communities#directory" : "/community-briefs#directory";

// These links are part of the authored division guides, independent of the catalog.
const divisionLinks: Record<string, string> = Object.fromEntries([
  "/one-dsd/team", "/one-dsd/amplify", "/one-dsd/team/listening",
  "/one-dsd/team/listening#stay-and-exit", "/one-dsd/amplify/discussion", "/one-dsd/team/follow-up",
].map(path => [path, path]));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!databaseConfigured()) return {};
  const resource = await getPublishedResource((await params).slug);
  return resource ? { title: resource.parent_title ? resource.title + " — " + resource.parent_title : resource.title, description: resource.summary.slice(0, 160) } : {};
}

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams?: Promise<{ path?: string; family?: string; original?: string }> }) {
  const requestedSlug = (await params).slug;
  if (requestedSlug === "dhs-equity-analysis-toolkit-2" && (await searchParams)?.original !== "1") permanentRedirect(toolkitHome);
  if (requestedSlug === toolkitSlug && !(await searchParams)?.path && (await searchParams)?.original !== "1") {
    permanentRedirect(toolkitHome);
  }
  if (requestedSlug.startsWith("dsd-practice-")) { const { guides } = await import("@/lib/dsd-practice/guides"); const guide = guides.find(g => `dsd-practice-${g.id}` === requestedSlug); if(guide) permanentRedirect(`/practice/disability/${guide.id}`); }
  // The HCBS pages are pages of this application; Ask's and search's links to them land there.
  const programPage = operationsHref(requestedSlug);
  if(programPage) permanentRedirect(programPage);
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
          <TeachingNote guide={resourceTeaching({slug:requestedSlug,kind:"course"})}/>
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
  const matched = community ? { ...labeled, body: withoutResearchNotes(labeled.body), summary: withoutResearchNotes(labeled.summary) } : labeled;
  // Owner rule 2027-01-01: no page shows the date of a source. Lesson blocks are matched to the published text first.
  const resource = { ...matched, title: withoutSourceDates(matched.title), body: withoutSourceDates(matched.body), summary: withoutSourceDates(matched.summary) };
  const context = await searchParams || {};
  const learningContext = context.path ? await LearningContext({ slug: resource.parent_slug || resource.slug, pathId: context.path, familyId: context.family }) : null;
  const sequenceQuery = context.path ? `?${new URLSearchParams({ path: context.path, ...(context.family ? { family: context.family } : {}) })}` : "";
  const [loadedChildren, owner] = await Promise.all([community ? publishedChildrenWithText(resource.id) : publishedChildren(resource.id), currentOwner()]);
  const children = loadedChildren.map(child => ({ ...child, title: withoutRetiredLabels(child.title), summary: community ? directorySummary("body" in child ? String(child.body) : undefined) ?? withoutResearchNotes(withoutRetiredLabels(child.summary)) : withoutRetiredLabels(child.summary) }));
  const paragraphs = readableBody(resource.body, resource.title, resource.summary).split(/\n{2,}/).filter(Boolean);
  // The summary is already visible above the reading area; omit only an exact opening duplicate.
  if (resource.summary && paragraphs[0]?.trim() === resource.summary.trim()) paragraphs.shift();
  const engagementContext = /community|co.design|engagement|consultation/i.test(resource.title + " " + resource.summary + " " + resource.body) ? <EngagementContext compact /> : null;
  const brief = practiceFor(resource.slug);
  const pills = <div>
    <span className="pill">{brief?.format ?? kindLabel(resource.kind)}</span>
    {resource.tier ? <span className={`pill ${resource.tier}`}>{tierLabel(resource.tier)}</span> : null}
    {resource.outcome_title ? <span className="pill">{resource.outcome_title}</span> : null}
    {resource.origin_unit === "dsd" ? <span className="pill">From the Disability Services Division</span> : null}
    {resource.audience.map(a => <span className="pill" key={a}>{a}</span>)}
  </div>;
  const trainingHref = trainingResourceHref(resource.legacy_id, trainings());
  const ownerLink = <>{resource.slug === "div-a11-white-supremacy-culture" ? <p><Link href="/learn/leadership/development/organizational-culture-dsd">Explore a DSD practice conversation</Link></p> : null}<p className="resource-ask"><Link href={resourceAskHref(resource, context.path, context.family)}>Ask about this resource</Link></p>{trainingHref ? <p><Link className="button" href={trainingHref}>Open the interactive training</Link></p> : null}{owner ? <p><Link className="button secondary" href={`/manage/${resource.id}`}>Edit or unpublish</Link></p> : null}</>;
  // Authored parts keep their own teaching, transcript and sources.
  // Word, Excel, PowerPoint and PDF copies plus sharing, on every course and resource (owner rule, 2026-11-10).
  const downloads = <ResourceDownloads slug={resource.slug} title={resource.title} noun={!brief && (resource.kind === "course" || resource.kind === "lesson") ? "course" : "resource"} />;
  const applied = <AppliedLearning title={resource.title} slug={resource.slug} path={context.path} family={context.family} />;
  // A community course carries one worked situation, where one has been written (docs/APPLIED-PRACTICE-OPPORTUNITIES.md).
  const written = practiceForSlug(resource.slug);
  const practice = written ? <PracticeMoment moment={written} skill={COMMUNITY_PRACTICE_SKILL} /> : null;
  const guide = resourceTeaching(resource);
  const added = findAddedCourse(resource.slug);
  if (added) return <AddedCourseView guide={guide} course={added.course} part={added.part} title={resource.title} summary={resource.summary} header={<>{engagementContext}{learningContext}{pills}{ownerLink}</>} references={resourceReferences(resource, added.course.sources)} after={<>{practice}{applied}{downloads}</>} />;
  const localGuide = ["dsd-workplace-listening", "dsd-workplace-team", "dsd-workplace-amplify"].includes(resource.slug)
    && resource.id.startsWith("00000000-d5d1-4000-8000-");
  const sourceLinks = localGuide ? divisionLinks : await publishedSourceLinks(resource.body);
  // Catalog courses read as Rise-style lessons (owner direction 2026-12-20) while the published text is the text the
  // lesson blocks were checked against; an edited lesson, or one without blocks, keeps the reading view below.
  const courseSlug = resource.parent_slug || resource.slug;
  const reading = courseDecision(courseSlug)?.action === "Read only";
  const riseFile = !reading && !community && (resource.kind === "course" || resource.kind === "lesson") ? riseCourseFile(resource.legacy_href) : null;
  const riseParent = resource.kind === "lesson" ? resource.parent_id : resource.id;
  // If the lesson list cannot be read, the page stays in the reading view rather than failing.
  const riseLessons = riseFile && riseParent ? await publishedChildrenWithHash(riseParent).catch(() => []) : [];
  const wholeSummaries = riseLessons.map(lesson => ({ ...lesson, title: withoutRetiredLabels(lesson.title), summary: wholeSentences(withoutRetiredLabels(lesson.summary).replace(/^\s*[-*•]\s+/, "")) }));
  const riseCourse = resource.kind === "course" ? riseCourseData(riseFile, resource, wholeSummaries, sequenceQuery) : null;
  const riseLesson = resource.kind === "lesson" ? riseLessonData(riseFile, { ...resource, body: matched.body }, wholeSummaries, sequenceQuery) : null;
  const video = resource.kind === "lesson" ? lessonVideo(resource.legacy_href) : null;
  const hero = resourceImage(resource.legacy_href);
  const intro = splitLead(resource.summary);
  // Long readings open in a Brief made of their own sentences, with Working (very long readings) and Full a click away.
  // They too are matched to the published text first, and shown without source dates.
  const versions = readingVersions(resource.slug, matched.body);
  // Exported readings with no paragraph breaks show their Brief and Working versions in paragraphs too (owner, 2026-12-01).
  const shaped = (text: string) => readableBody(text, resource.title, resource.summary);
  const part = (text: string) => { const list = shaped(text).split(/\n{2,}/).filter(Boolean); if (resource.summary && list[0]?.trim() === resource.summary.trim()) list.shift(); return list; };
  const depthReading = versions ? <ReadingDepth initial={resource.slug === "community-african-american" ? "full" : "brief"} choices={[
    { id: "brief", label: "Brief", words: versions.brief.words, reading: <ResourceReading paragraphs={part(versions.brief.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
    ...(versions.working ? [{ id: "working" as const, label: "Working", words: versions.working.words, reading: <ResourceReading paragraphs={part(versions.working.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> }] : []),
    { id: "full", label: "Full", words: versions.words, reading: <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
  ]} /> : null;
  if (community && !resource.parent_slug && resource.kind === "community_brief") {
    const groups = new Map<string, typeof children>();
    for (const child of children) {
      const label = sentenceCase(child.title);
      const items = groups.get(label) ?? [];
      items.push(child);
      groups.set(label, items);
    }
    return <div className={`shell ${briefLayout.story}`}>
      <p className="crumbs"><Link href={briefsIndex()}>Minnesota Communities</Link> · <Link href="/access-and-support#language">Language assistance</Link></p>
      <BriefHero slug={resource.slug} title={resource.title} />
      <BriefIntroduction slug={resource.slug} title={resource.title} />
      <CommunityLesson slug={resource.slug} title={resource.title} goals={<><CommunityContributions slug={resource.slug} /><BriefGoals slug={resource.slug} /></>} />
      <details className="transcript" id={resource.slug==="community-african-american"?undefined:"brief-reading"}>
        <summary id="full-brief">Read the full brief and sources</summary>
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
        {downloads}{ownerLink}{pills}
        {["community-american", "community-minnesota"].includes(resource.slug) && <WhereThisFits place="community-brief" />}
      </details>
      <DisabilityConversation slug={resource.slug} />
      <p><Link href={briefsIndex()}>Find another community brief</Link></p>
    </div>;
  }
  if (brief) return <article className="shell">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › {brief.format}</nav>
    <h1>{brief.title}</h1>
    <QuickPractice item={brief} />
    {learningContext}
    <RelatedLearning slug={resource.slug} />
    <details className="focus-choices">
      <summary>Explore the background and examples ({children.length})</summary>
      {resource.summary && <p>{resource.summary}</p>}
      <ol>{children.map(child => <li key={child.slug}><Link prefetch={false} href={"/r/"+child.slug+sequenceQuery}>{child.title}</Link></li>)}</ol>
      <ResourceSources references={resourceReferences(resource)} />
      {paragraphs.length > 0 && <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>}
      {engagementContext}
      {ownerLink}
    </details>
    <details className="focus-choices">
      <summary>More ways to practice</summary>
      <TeachingNote guide={guide} compact />
      {practice}{applied}
    </details>
    {downloads}
  </article>;
  return <div className="shell">
    <p className="crumbs">
      {resource.collection_id ? <Link href={resource.collection_id === "courses" ? "/learn" : `/library?collection=${resource.collection_id}`}>{resource.collection_title}</Link> : null}
      {resource.parent_slug ? <> › <Link href={`/r/${resource.parent_slug}${sequenceQuery}`}>{resource.parent_title}</Link></> : null}
    </p>
    <PageBand title={resource.title} lead={intro.lead.trim() === resource.title.trim() ? "" : intro.lead} image={hero?.src ?? null}>{intro.rest ? <p className="reading">{intro.rest}</p> : null}</PageBand>
    {courseSlug === toolkitSlug && <p className="note">This reading is from an earlier edition. <Link href={toolkitHome}>Open the current six-step toolkit</Link>.</p>}
    {(courseSlugs.includes(courseSlug) || courseSlug.startsWith("minnesota-s-olmstead-plan-2026") || courseSlug==="sm-senior-leader-sessions") && <p className="note">The Subcabinet approved the plan on December 11, 2026. For current goals, use the <Link href="/olmstead">guide to Minnesota’s Olmstead Plan</Link> or the <a href={planPdf}>approved plan (PDF)</a>. Earlier proposals give historical context.</p>}
    <CourseLocation slug={courseSlug} />
    <TeachingNote guide={guide} context={resource.kind==="reading" ? "A related idea to explore in your work" : undefined} compact={community || Boolean(resource.parent_slug) || !["course","tool","job_aid","practice_note","curriculum","learning_module","learning_lesson","program_framework","checklist"].includes(resource.kind)}>
      {(resource.kind==="course" || resource.kind==="lesson") && !community && !reading && <InPractice key={resource.slug} subject={resource.title} context={resource.parent_title ?? resource.slug} objective={resource.summary} objectiveShown lesson={guide} />}
    </TeachingNote>
    {resource.kind === "course" && <RelatedLearning slug={resource.slug} />}
    {resource.slug === "dc-t23-writing-a-team-agreement" && <AgreementSlips unit={currentUnit().id} />}
    {resource.slug === "dc-t14-welcoming-new-team-members" && <NewcomerConversations unit={currentUnit().id} />}
    {resource.parent_slug === "dc-t14-welcoming-new-team-members" && <p><Link href={`/r/dc-t14-welcoming-new-team-members${sequenceQuery}#newcomer-conversations`}>Use the newcomer conversations guide</Link></p>}
    {engagementContext}
    {learningContext}
    {pills}
    {ownerLink}
    {/* The practice recording the older lesson player offered (one-codebase step 4: old lesson addresses open this page). */}
    {resource.slug === 'stay-and-exit-interviews--practice-conversation' ? <figure><figcaption>Listen to the practice opening</figcaption><MediaFailure message="This recording could not be loaded. Its words are on this page."><audio controls preload="none" src="/audio/learning-examples/stay-opening.wav?v=1ba79dbcfc0c" aria-label="The practice opening">Your browser cannot play this recording.</audio></MediaFailure></figure> : null}
    {resource.legacy_id?.startsWith('manual-companion:') ? <p><Link href={`/practice/manual-companion?section=manual&page=${encodeURIComponent(resource.legacy_id.slice('manual-companion:'.length))}`}>Open this job aid in the Practice Companion</Link></p> : null}
    <ResourceSources references={resourceReferences(resource)} />
    {resource.kind === "lesson" && video ? <LessonVideo video={video} title={resource.title} /> : null}
    {riseLesson ? <RiseLessonView key={resource.slug} course={riseLesson.nav} lessonId={riseLesson.lessonId} blocks={riseLesson.blocks} sources={riseLesson.sources} links={sourceLinks} format={riseLesson.format} /> : null}
    {!reading && resource.kind === "lesson" ? <LessonPractice legacyHref={resource.legacy_href} /> : null}
    {!community && !reading && !guide && (resource.kind === "course" || resource.kind === "lesson")
        ? <InPractice key={resource.slug} subject={resource.title} context={resource.parent_title ?? resource.slug} objective={resource.summary} objectiveShown={!intro.rest} />
        : null}
    {riseCourse ? <RiseCourseOverview course={riseCourse} /> : children.length ? <>
      <h2>{reading ? "In this reading" : resource.kind === "course" ? "Lessons" : "In this resource"}</h2>
      <ol className="list" style={{ listStyle: "decimal", paddingLeft: "2.75rem" }}>{children.map(child => <li key={child.slug}><Link href={`/r/${child.slug}${sequenceQuery}`}><strong>{sentenceCase(child.title)}</strong></Link><p>{wholeSentences(child.summary.replace(/^\s*[-*•]\s+/, ""))}</p></li>)}</ol>
    </> : null}
    {riseLesson ? null : paragraphs.length && resource.body.trim() !== resource.summary.trim() ? children.length ? <details className="transcript resource-context" open={Boolean(depthReading)}>
      <summary>{!reading && resource.kind === "course" ? "Read the course overview and context" : "Read the full resource and context"}</summary>
      {/* A reading with a Brief opens on it here too, so the short version is in view under the list of parts. */}
      <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>
    </details> : <div className="reading resource-body" style={{ marginTop: "1.25rem" }}>{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div> : null}
    {practice}
    {applied}
    {community ? <WhereThisFits place="community-brief" /> : null}
    {downloads}
  </div>;
}
