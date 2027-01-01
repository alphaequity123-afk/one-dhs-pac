import { notFound } from "next/navigation";
import { WorkplaceProgram, amplifyViews } from "@/components/workplace-program";
import { amplifyActivities } from "@/lib/workplace/activities";

type Props = { params: Promise<{ path?: string[] }> };

export async function generateMetadata({ params }: Props) {
  const { path = [] } = await params;
  const title = Object.hasOwn(amplifyActivities, path[0]) ? amplifyActivities[path[0]].title : "";
  return { title: title ? title + " | Amplify Equity" : "Amplify Equity | One DSD Workplace" };
}

export default async function AmplifyPage({ params }: Props) {
  const { path = [] } = await params;
  if (path.length > 1 || (path[0] && !amplifyViews.includes(path[0]))) notFound();
  return <WorkplaceProgram program="amplify" view={path[0]}/>;
}
