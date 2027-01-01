import { notFound } from "next/navigation";
import { WorkplaceProgram } from "@/components/workplace-program";
import { teamActivities } from "@/lib/workplace/activities";

type Props = { params: Promise<{ tool: string }> };

function activity(tool: string) {
  if (!Object.hasOwn(teamActivities, tool)) notFound();
  return teamActivities[tool];
}

export async function generateMetadata({ params }: Props) {
  return { title: activity((await params).tool).title + " | One DSD Team" };
}

export default async function TeamActivity({ params }: Props) {
  const { tool } = await params;
  activity(tool);
  return <WorkplaceProgram program="team" view={tool}/>;
}
