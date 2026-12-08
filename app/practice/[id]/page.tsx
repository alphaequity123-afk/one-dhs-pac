import { redirect, notFound } from "next/navigation";
import { legacyPracticeHref } from "@/lib/dsd-practice/legacy-routes";
export default async function Practice({params}:{params:Promise<{id:string}>}) { const {id}=await params; const href=legacyPracticeHref(id); if (!href) notFound(); redirect(href); }
