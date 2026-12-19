import Link from "next/link";
import { notFound } from "next/navigation";
import { GuidedDecision } from "@/components/guided-decision";
import { ScenarioLens } from "@/components/work-lens";
import { cfssSummarySlug, staffScenarios } from "@/lib/staff-scenarios";
import { currentUnit } from "@/lib/unit";
import { databaseConfigured } from "@/lib/db";
import { getPublishedResource } from "@/lib/kb/resources";
import { attributedPolicySource } from "@/lib/kb/attributed-source";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return { title: staffScenarios.find(s => s.slug === slug)?.title ?? "Staff scenarios" };
}
export default async function StaffScenario({ params }: Props) {
  const { slug } = await params;
  const scenario = staffScenarios.find(s => s.slug === slug);
  if (!scenario || currentUnit().id !== "dsd") notFound();
  const policy = slug === "cfss-notice";
  const resource = policy && databaseConfigured() ? await getPublishedResource(cfssSummarySlug) : undefined;
  const original = resource?.source_url ?? attributedPolicySource(resource?.kind, resource?.body ?? "");
  return <div className="shell decision-detail">
    <Link href="/#staff-scenarios-title">Back to staff scenarios</Link>
    <h1>{scenario.title}</h1>
    <ScenarioLens key={slug} family={scenario.family} program={scenario.program}>
      <GuidedDecision task={scenario.task} example={scenario.situation} askQuestion={scenario.question}
        resources={policy ? <section className="scenario-source"><h2>Check the program source</h2>
          {resource && <p><Link href={"/r/" + cfssSummarySlug} target="_blank" rel="noreferrer">{resource.title} (opens in a new tab)</Link></p>}
          {original ? <p><a href={original} target="_blank" rel="noreferrer">Read the original Minnesota DHS guidance (opens in a new tab)</a></p> : <p>Ask the person responsible for the program which guidance applies.</p>}
          <p>Does the guidance cover this notice? Jot down what you still need to confirm before you change the wording.</p>
        </section> : <section className="scenario-source"><h2>Prepare for the conversation</h2>
          <p>Try opening with “Where in the process are people getting stuck?” Give the colleague room to describe what they have heard.</p>
          <Link href="/understanding-into-action" target="_blank" rel="noreferrer">Explore listening and follow-through in Understanding into Action (opens in a new tab)</Link>
        </section>} />
    </ScenarioLens>
  </div>;
}
