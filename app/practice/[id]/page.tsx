import { redirect, notFound } from "next/navigation";
import { practiceRoutes } from "@/lib/dsd-practice/legacy-routes";
export default async function Practice({params}:{params:Promise<{id:string}>}) { const {id}=await params; if (!Object.hasOwn(practiceRoutes,id)) notFound(); redirect(`/practice/disability/${practiceRoutes[id]}`); }
