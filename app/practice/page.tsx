import { redirect } from "next/navigation";
import { legacyPracticeHref } from "@/lib/dsd-practice/legacy-routes";
import { byUnit } from "@/lib/unit";
// One DHS: the practice guides are written for the Disability Services Division, so the bare address opens Tools for your work.
export default async function Practice({ searchParams }: {searchParams: Promise<{topic?: string}>}) { const {topic} = await searchParams; redirect((topic && legacyPracticeHref(topic)) || byUnit({ dsd: "/practice/disability", dhs: "/learn/tools" })); }
