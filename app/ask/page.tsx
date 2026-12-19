import { byUnit, currentUnit } from "@/lib/unit";
import { lessonForTopic, lessonHref } from "@/lib/racism/lessons";
import { moduleById, moduleHref } from "@/lib/leadership/development/modules";
import Link from "next/link";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { LEARNING_PATHS, PATHWAY_ASK_QUESTIONS, learningHref } from "@/lib/learning/paths";
import { PRACTICE_ASK_QUESTIONS } from "@/lib/learning/practice-ask";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource } from "@/lib/kb/resources";
import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";
import { DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string; draft?: string; leadershipModule?: string; learningTopic?: string; learningPath?: string; learningFamily?: string; resource?: string; community?: string; communityPart?: string; path?: string; legacyKind?: string; legacyId?: string }> }) {
  const raw = await searchParams;
  const { q, draft: rawDraft, leadershipModule, learningTopic: rawTopic, learningPath, learningFamily, resource, community, communityPart, path: practicePath, legacyKind, legacyId } = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, typeof value === 'string' ? value : undefined]),
  ) as Record<string, string | undefined>;
  const draft = rawDraft?.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 4000);
  const racismLesson = lessonForTopic(rawTopic);
  const learningTopic = racismLesson ? rawTopic : rawTopic === "tone-policing" || rawTopic === "intercultural-communication" || rawTopic === "community-intersectionality" || rawTopic === "organizational-culture-dsd" ? rawTopic : undefined;
  const leadership = moduleById(leadershipModule);
  const path = LEARNING_PATHS.find(item => item.id === learningPath);
  const family = JOB_FAMILIES.find(item => item.id === learningFamily);
  const resourceSlug = resource && /^[a-z0-9][a-z0-9-]{0,199}$/i.test(resource) ? resource : undefined;
  const communitySlug = community && /^[a-z0-9][a-z0-9-]{0,99}$/i.test(community) ? community : undefined;
  const communitySection = communityPart && /^[a-z0-9][a-z0-9-]{0,99}$/i.test(communityPart) ? communityPart : undefined;
  const practice = practicePath && Object.hasOwn(PRACTICE_ASK_QUESTIONS, practicePath) ? practicePath : undefined;
  const legacyPrefixes: Record<string, string> = { resource: "/resources", reading: "/source-reading", podcast: "/podcasts" };
  const legacyResource = legacyKind && Object.hasOwn(legacyPrefixes, legacyKind) && legacyId && /^[a-z0-9][a-z0-9-]{0,199}$/i.test(legacyId) ? { kind: legacyKind, id: legacyId, href: `${legacyPrefixes[legacyKind]}/${legacyId}` } : undefined;
  const selectedResource = resourceSlug && databaseConfigured() ? await getPublishedResource(resourceSlug).catch(error => { console.error("ask: starting resource could not be loaded", error instanceof Error ? error.message : error); return undefined; }) : undefined;
  const resourceTitle = selectedResource?.title.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 180);
  const communityName = communitySlug?.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  const suggested = resourceTitle ? byUnit({ dhs: `How can I apply the guidance in ${resourceTitle} to my work?`, dsd: `How can I apply the guidance in ${resourceTitle} to Disability Services Division work, with a concrete example and clear distinctions between requirements and suggestions?` })
    : communityName ? `How can I use the ${communityName} brief to prepare for respectful engagement, ask about people's preferences, and avoid assuming that one person represents a whole community?`
    : practice ? PRACTICE_ASK_QUESTIONS[practice]
    : path ? PATHWAY_ASK_QUESTIONS[path.id] : undefined;
  const practiceReturn = practice === "equity-toolkit" ? byUnit({ dsd: "/equity-review/toolkit", dhs: DHS_EQUITY_TOOLKIT }) : `/practice/${practice}`;
  const practiceContext = new URLSearchParams({ ...(path ? { learningPath: path.id } : {}), ...(family ? { learningFamily: family.id } : {}) }).toString();
  const resourceContext = new URLSearchParams({ ...(path ? { path: path.id } : {}), ...(family ? { family: family.id } : {}) }).toString();
  const returnTarget = racismLesson ? { kind: "practice" as const, id: `racism-practice:${racismLesson.id}`, href: `${lessonHref(racismLesson.id)}#practice` } : learningTopic === "organizational-culture-dsd" ? { kind: "practice" as const, id: "dsd-organizational-culture", href: "/learn/leadership/development/organizational-culture-dsd#work-tool" } : leadership ? { kind: "practice" as const, id: `leadership:${leadership.id}`, href: `${moduleHref(leadership.id)}#work-tool` } : practice ? { kind: "practice" as const, id: practice, href: `${practiceReturn}${practiceContext ? `?${practiceContext}` : ""}` }
    : legacyResource ? { kind: "resource" as const, id: `${legacyResource.kind}:${legacyResource.id}`, href: legacyResource.href }
    : resourceSlug ? { kind: "resource" as const, id: resourceSlug, href: `/r/${resourceSlug}${resourceContext ? `?${resourceContext}` : ""}` }
    : communitySlug ? { kind: "community" as const, id: `${communitySlug}${communitySection ? `:${communitySection}` : ""}`, href: `/minnesota-communities/${communitySlug}${communitySection ? `/${communitySection}` : ""}` } : undefined;
  const dsd = currentUnit().id === "dsd";
  return <div className="shell ask-page">
    <h1>Ask about your work</h1>
    {dsd?<p>What decision are you facing? Ask can suggest a next step, explain why it matters and connect you to a tool. Leave out names and case details.</p>:<p>Describe the work, the decision you face and where you feel stuck. Leave out names and case details.</p>}
    <AskForm
      key={draft ? `draft:${draft}` : "ask"}
      automaticVoice={dsd}
      live={dsd}
      liveOrigin={dsd ? process.env.COMBINED_VOICE_ORIGIN : undefined}
      reviewBeforeSend={Boolean(draft)}
      initialQuestion={draft || q || suggested || ""}
      returnTarget={returnTarget}
      leadershipModule={leadership?.id}
      learningTopic={learningTopic}
    />
    {dsd && <p><Link href="/document-review">Analyze a document with the equity, policy or program tools</Link></p>}
    <p><Link href="/understanding-into-action">Understanding into Action</Link> offers principles for listening, adapting, and following through in everyday work.</p>
    {leadership ? <p>Learning context: {leadership.title}. <Link href={moduleHref(leadership.id)}>Return to the module</Link></p> : null}
    {practice ? <p><Link href={`${practiceReturn}${practiceContext ? `?${practiceContext}` : ""}`}>Return to practice</Link></p> : null}
    {communitySlug ? <p><Link href={`/minnesota-communities/${communitySlug}${communitySection ? `/${communitySection}` : ""}`}>Return to community brief</Link></p> : null}
    {legacyResource ? <p><Link href={legacyResource.href}>Return to resource</Link></p> : null}
    {resourceSlug ? <p><Link href={`/r/${resourceSlug}${resourceContext ? `?${resourceContext}` : ""}`}>Return to resource</Link></p> : null}
    {path ? <p><Link href={learningHref({ task: path.id, family: family?.id })}>Return to {path.title}</Link></p> : null}
    {learningTopic ? <p>Learning context: <Link href={racismLesson ? lessonHref(racismLesson.id) : learningTopic === "tone-policing" ? "/learn/leadership/development/tone-policing" : learningTopic === "community-intersectionality" ? "/learn/leadership/development/community-intersectionality" : learningTopic === "organizational-culture-dsd" ? "/learn/leadership/development/organizational-culture-dsd" : "/learn/leadership/development/communication"}>Return to {racismLesson ? racismLesson.title : learningTopic === "tone-policing" ? "tone policing" : learningTopic === "community-intersectionality" ? "intersectionality, community and disability" : learningTopic === "organizational-culture-dsd" ? "workplace norms" : "intercultural communication"}</Link></p> : null}
    {q && !draft ? <AutoAsk /> : null}
  </div>;
}
