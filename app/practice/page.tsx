import { redirect } from "next/navigation";
import { practiceRoutes } from "@/lib/dsd-practice/legacy-routes";
export default async function Practice({ searchParams }: {searchParams: Promise<{topic?: string}>}) { const {topic} = await searchParams; redirect(topic && Object.hasOwn(practiceRoutes,topic) ? `/practice/disability/${practiceRoutes[topic]}` : "/practice/disability"); }
