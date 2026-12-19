import { storyImage } from "@/lib/communities/story-image";
import { thumbnail } from "@/lib/learning/thumbnail";
import { DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";
import { BlackMinnesotans } from "@/components/black-minnesotans";
import { InPractice } from "@/components/in-practice";
import { BriefPractice, hasBriefPractice } from "@/components/brief-practice";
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
import { leadershipCourseHref } from "@/lib/leadership/course-href";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource, publishedChildren, publishedChildrenWithText } from "@/lib/kb/resources";
import { currentOwner } from "@/lib/auth";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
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
import { COMMUNITY_PRACTICE_SKILL, practiceForSlug } from "@/lib/community-practice/practices";
import { ResourceDownloads } from "@/components/resource-downloads";
import { directorySummary, readableBody, sentenceCase, wholeSentences } from "@/lib/downloads/resource";
import { ReadingDepth } from "@/components/reading-depth";
import { readingVersions } from "@/lib/depth/versions";
import { withoutResearchNotes } from "@/lib/kb/research-notes";
import { withoutRetiredLabels } from "@/lib/kb/retired-labels";
import styles from "./course-entry.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!databaseConfigured()) return {};
  const resource = await getPublishedResource((await params).slug);
  return resource ? { title: resource.parent_title ? resource.title + " — " + resource.parent_title : resource.title, description: resource.summary.slice(0, 160) } : {};
}

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams?: Promise<{ path?: string; family?: string }> }) {
  const requestedSlug = (await params).slug;
  if (requestedSlug.startsWith("dsd-practice-")) { const { guides } = await import("@/lib/dsd-practice/guides"); const guide = guides.find(g => `dsd-practice-${g.id}` === requestedSlug); if(guide) permanentRedirect(`/practice/disability/${guide.id}`); }
  // A research-based leadership course has its own page; Ask's links to it land there.
  const developmentHref = developmentResourceHref((await params).slug);
  if (developmentHref) permanentRedirect(developmentHref);
  const leadership = deepCourse((await params).slug);
  if (leadership) permanentRedirect(leadershipCourseHref(leadership.id));
  if (!databaseConfigured()) return <Unavailable what="This resource" />;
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
  const trainingLink = trainingHref && <Link className="button" href={trainingHref}>Open the interactive training</Link>;
  const ownerLink = <>{resource.slug === "div-a11-white-supremacy-culture" ? <p><Link href="/learn/leadership/development/organizational-culture-dsd">Explore a DSD practice conversation</Link></p> : null}<p><Link href={resourceAskHref(resource, context.path, context.family)}>Ask about this resource</Link></p>{owner ? <p><Link className="button secondary" href={`/manage/${resource.id}`}>Edit or unpublish</Link></p> : null}</>;
  // Authored parts keep their own teaching, transcript and sources.
  // Word, Excel, PowerPoint and PDF copies plus sharing, on every course and resource (owner rule, 2026-11-10).
  const downloads = <ResourceDownloads slug={resource.slug} title={resource.title} noun={resource.kind === "course" || resource.kind === "lesson" ? "course" : "resource"} />;
  const applied = <AppliedLearning title={resource.title} slug={resource.slug} path={context.path} family={context.family} />;
  // A community course carries one worked situation, where one has been written (docs/APPLIED-PRACTICE-OPPORTUNITIES.md).
  const written = practiceForSlug(resource.slug);
  const practice = written ? <PracticeMoment moment={written} skill={COMMUNITY_PRACTICE_SKILL} /> : null;
  const added = findAddedCourse(resource.slug);
  if (added) {
    const firstPart = added.part ?? added.course.parts[0];
    const header = <>
      {firstPart && <nav className={styles.actions} aria-label="Lesson navigation">
        {added.part
          ? <a href={`#part-${firstPart.number}`}>Go to the lesson overview</a>
          : <Link className="button" href={`/r/${firstPart.slug}${sequenceQuery}`}>Start the first lesson</Link>}
        {!added.part && <a href={`#part-${firstPart.number}`}>Browse lessons</a>}
      </nav>}
      {learningContext}
      <details className={styles.tools}>
        <summary>Downloads, sharing and course tools</summary>
        {downloads}{ownerLink}{pills}
      </details>
      {engagementContext}
    </>;
    return <AddedCourseView course={added.course} part={added.part} title={resource.title} summary={resource.summary} header={header} references={resourceReferences(resource, added.course.sources)} after={<>{practice}{applied}</>} />;
  }
  const sourceLinks = await publishedSourceLinks(resource.body);
  const hero = resourceImage(resource.legacy_href);
  const intro = splitLead(resource.summary);
  // Long readings open in a Brief made of their own sentences, with Working (very long readings) and Full a click away.
  const versions = readingVersions(resource.slug, resource.body);
  // Exported readings with no paragraph breaks show their Brief and Working versions in paragraphs too (owner, 2026-12-01).
  const shaped = (text: string) => readableBody(text, resource.title, resource.summary);
  const part = (text: string) => { const list = shaped(text).split(/\n{2,}/).filter(Boolean); if (resource.summary && list[0]?.trim() === resource.summary.trim()) list.shift(); return list; };
  const isBrief = community && hasBriefPractice(resource.slug);
  const depthReading = versions ? <ReadingDepth initial={isBrief ? "full" : "brief"} choices={[
    { id: "brief", label: "Brief", words: versions.brief.words, reading: <ResourceReading paragraphs={part(versions.brief.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
    ...(versions.working ? [{ id: "working" as const, label: "Working", words: versions.working.words, reading: <ResourceReading paragraphs={part(versions.working.text)} internalLinks={sourceLinks} resourceSlug={resource.slug} /> }] : []),
    { id: "full", label: "Full", words: versions.words, reading: <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} /> },
  ]} /> : null;
  if (isBrief) {
    const topicPilot = resource.slug === "community-african-american";
    const groups = new Map<string, typeof children>();
    for (const child of children) {
      const label = sentenceCase(child.title);
      const items = groups.get(label) ?? [];
      items.push(child);
      groups.set(label, items);
    }
    return <div className="shell">
      <p className="crumbs"><a href={currentUnit().id === "dsd" ? "/minnesota-communities" : "/library?collection=minnesota-communities"}>Minnesota communities</a></p>
      <h1>{resource.title}</h1>
      {currentUnit().id === "dsd" && <a href={"/community-stories#brief/" + resource.slug.slice(10)}>
        <img width="1440" height="810" style={{display:"block",width:"100%",height:"auto",maxHeight:"32rem",objectFit:"cover",objectPosition:"50% 32%",borderRadius:14}} src={storyImage(resource.slug.slice(10),"md")} alt={topicPilot?"Denise and Aunt Jo sharing a laugh on the front steps.":""}/>
        Open the interactive story and conversation guide
      </a>}
      {learningContext}
      {topicPilot ? <BlackMinnesotans /> : <nav className={styles.actions} aria-label="Explore the brief">
        <a href="#brief-conversation">Try a conversation</a>
        {children.length > 0 && <a href="#related-readings">Related readings ({children.length})</a>}
      </nav>}
      <details className="transcript">
        <summary id="full-brief">Full brief and sources</summary>
        {engagementContext}
        <ResourceSources references={resourceReferences(resource)} />
        {resource.summary && <p>{resource.summary}</p>}
        <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>
      </details>
      {!topicPilot && <div id="brief-conversation" className={styles.conversation} tabIndex={-1}>
        <BriefPractice slug={resource.slug} title={resource.title} />
      </div>}
      {children.length > 0 && <details className="transcript">
        <summary id="related-readings">Related readings ({children.length})</summary>
        {Array.from(groups, ([label,items]) => <details key={label}>
          <summary>{label} ({items.length})</summary>
          <ul>{items.map((item,i) => <li key={item.slug}>
            <Link href={`/r/${item.slug}${sequenceQuery}`}>{label}{items.length > 1 ? " · " + (i+1) : ""}</Link>
            <p>{wholeSentences(item.summary.replace(/^\s*[-*•]\s+/, ""))}</p>
          </li>)}</ul>
        </details>)}
      </details>}
      <details className="transcript">
        <summary>Downloads and other tools</summary>
        {downloads}{ownerLink}{trainingLink}{pills}{practice}{applied}
      </details>
    </div>;
  }
  const toolkitHome = "/r/" + resource.slug === DHS_EQUITY_TOOLKIT;
  const toolkitLesson = "/r/" + resource.parent_slug === DHS_EQUITY_TOOLKIT;
  if (toolkitHome || toolkitLesson) {
    // Use only published lessons and respect the order and path of the current program.
    const lessons = toolkitLesson && resource.parent_id
      ? await publishedChildren(resource.parent_id)
      : children;
    const position = toolkitLesson ? lessons.findIndex(item => item.slug === resource.slug) : -1;
    const previous = position > 0 ? lessons[position-1] : null;
    const next = toolkitHome || position >= 0 ? lessons[position+1] : null;
    const reading = <div className="reading resource-body">
      {depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}
    </div>;
    return <div className="shell">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link>
        {toolkitLesson && <> › <Link href={DHS_EQUITY_TOOLKIT + sequenceQuery}>Course</Link></>}
      </nav>
      <h1>{resource.title}</h1>
      {position >= 0 && <p className="eyebrow">Lesson {position+1} of {lessons.length}</p>}
      {resource.summary && <p className="reading">{resource.summary}</p>}
      {toolkitLesson && learningContext}
      {toolkitLesson || !lessons.length ? reading : null}
      <nav className={styles.actions} aria-label="Toolkit lesson navigation">
        {previous && <Link href={`/r/${previous.slug}${sequenceQuery}`}>Previous lesson</Link>}
        {next ? <Link className="button" href={`/r/${next.slug}${sequenceQuery}`}>
          {toolkitHome ? "Start course" : "Next lesson"} · {sentenceCase(withoutRetiredLabels(next.title))}
        </Link> : <Link className="button" href="/learn/equity-toolkit/practice#try-a-practice-decision">Try a practice decision</Link>}
        {next && <Link href="/learn/equity-toolkit/practice#try-a-practice-decision">Optional practice</Link>}
        {toolkitHome && <a href="/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision">Show me how to compare reminder options</a>}
      </nav>
      {toolkitHome && learningContext}
      {lessons.length > 0 && <details className="transcript">
        <summary>All lessons ({lessons.length})</summary>
        <ol>{lessons.map(item => <li key={item.slug}>
          <Link href={`/r/${item.slug}${sequenceQuery}`} aria-current={item.slug === resource.slug ? "page" : undefined}>{sentenceCase(withoutRetiredLabels(item.title))}</Link>
          <p>{wholeSentences(withoutRetiredLabels(item.summary).replace(/^\s*[-*•]\s+/, ""))}</p>
          {item.kind === "lesson" && item.legacy_href && /^\/courses\/[^/]+\/[^/]+/.test(item.legacy_href) &&
            <p><Link href={item.legacy_href}>Open the interactive lesson</Link></p>}
        </li>)}</ol>
      </details>}
      {toolkitHome && lessons.length > 0 && <details className="transcript">
        <summary>Full course overview</summary>{reading}
      </details>}
      <details className="transcript">
        <summary>Sources, downloads and tools</summary>
        <ResourceSources references={resourceReferences(resource)} />
        {engagementContext}{downloads}{ownerLink}{pills}
      </details>
      <details className="transcript">
        <summary>More practice and reflection</summary>
        <InPractice key={resource.slug} subject={resource.title} context={resource.parent_title ?? resource.slug} objective={resource.summary} />
        {practice}{applied}
      </details>
    </div>;
  }
  const courseEntry = !community && (resource.kind === "course" || resource.kind === "lesson");
  const firstLesson = resource.kind === "course" ? children[0] : null;
  const showReading = paragraphs.length > 0 && resource.body.trim() !== resource.summary.trim();
  const tools = <>{pills}{downloads}{ownerLink}{!courseEntry && trainingLink}</>;
  return <div className="shell">
    <p className="crumbs">
      {resource.collection_id ? <Link href={resource.collection_id === "courses" ? "/learn" : `/library?collection=${resource.collection_id}`}>{resource.collection_title}</Link> : null}
      {resource.parent_slug ? <> › <Link href={`/r/${resource.parent_slug}${sequenceQuery}`}>{resource.parent_title}</Link></> : null}
    </p>
    <PageBand title={resource.title} lead={intro.lead.trim() === resource.title.trim() ? "" : intro.lead} image={hero?.src ?? (courseEntry && currentUnit().id === "dsd" ? thumbnail(resource.slug,resource.title) : null)}>{intro.rest ? <p className="reading">{intro.rest}</p> : null}</PageBand>
    {courseEntry && <nav className={styles.actions} aria-label="Learning options">
      {trainingLink}
      {firstLesson
        ? <Link className="button" href={`/r/${firstLesson.slug}${sequenceQuery}`}>Start the first lesson</Link>
        : showReading && !children.length && <a className={trainingHref ? undefined : "button"} href="#lesson-reading">{trainingHref ? "Read the transcript" : "Start reading"}</a>}
      <a href="#course-practice">Try a practice situation</a>
      <a href="#course-tools">Downloads and tools</a>
    </nav>}
    {resource.slug === "dc-t23-writing-a-team-agreement" && <AgreementSlips unit={currentUnit().id} />}
    {resource.slug === "dc-t14-welcoming-new-team-members" && <NewcomerConversations unit={currentUnit().id} />}
    {resource.parent_slug === "dc-t14-welcoming-new-team-members" && <p><Link href={`/r/dc-t14-welcoming-new-team-members${sequenceQuery}#newcomer-conversations`}>Use the newcomer conversations guide</Link></p>}
    {engagementContext}
    {learningContext}
    {!courseEntry && tools}
    {resource.slug === 'stay-and-exit-interviews--practice-conversation' ? <p><Link href="/courses/stay-and-exit-interviews/se-how">Open the interactive lesson and listen to the practice example</Link></p> : null}
    {resource.legacy_id?.startsWith('manual-companion:') ? <p><Link href={`/practice/manual-companion?section=manual&page=${encodeURIComponent(resource.legacy_id.slice('manual-companion:'.length))}`}>Open this job aid in the Practice Companion</Link></p> : null}
    {!courseEntry && <ResourceSources references={resourceReferences(resource)} />}
    {community && <BriefPractice slug={resource.parent_slug?.startsWith("community-") ? resource.parent_slug : resource.slug} title={resource.title} />}
    {children.length ? <>
      <h2>{resource.kind === "course" ? "Lessons" : "In this resource"}</h2>
      <ol className="list" style={{ listStyle: "decimal", paddingLeft: "1.4rem" }}>{children.map(child => <li key={child.slug}><Link href={`/r/${child.slug}${sequenceQuery}`}><strong>{sentenceCase(child.title)}</strong></Link><p>{wholeSentences(child.summary.replace(/^\s*[-*•]\s+/, ""))}</p>{child.kind === "lesson" && child.legacy_href && /^\/courses\/[^/]+\/[^/]+/.test(child.legacy_href) ? <p><Link href={child.legacy_href}>Open the interactive lesson</Link></p> : null}</li>)}</ol>
    </> : null}
    {showReading ? children.length ? <details className="transcript resource-context" open={Boolean(depthReading)}>
      <summary>{resource.kind === "course" ? "Read the course overview and context" : "Read the full resource and context"}</summary>
      {/* A reading with a Brief opens on it here too, so the short version is in view under the list of parts. */}
      <div className="reading resource-body">{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div>
    </details> : <div id={courseEntry ? "lesson-reading" : undefined} tabIndex={courseEntry ? -1 : undefined} className={`reading resource-body${courseEntry ? " " + styles.target : ""}`} style={{ marginTop: "1.25rem" }}>{depthReading ?? <ResourceReading paragraphs={paragraphs} internalLinks={sourceLinks} resourceSlug={resource.slug} />}</div> : null}
    {courseEntry && <div className={styles.target} id="course-practice" tabIndex={-1}>
      <InPractice key={resource.slug} subject={resource.title} context={resource.parent_title ?? resource.slug} />
    </div>}
    {practice}
    {applied}
    {courseEntry && <section className={styles.target} id="course-tools" aria-labelledby="course-tools-title" tabIndex={-1}>
      <h2 id="course-tools-title">Downloads and tools</h2>
      {tools}
      <ResourceSources references={resourceReferences(resource)} />
    </section>}
  </div>;
}
