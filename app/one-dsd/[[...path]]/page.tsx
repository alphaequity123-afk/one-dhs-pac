import { redirect } from "next/navigation";
export default async function FormerProgramPage({params}:{params:Promise<{path?:string[]}>}) {
 const {path=[]}=await params;
 redirect(path.length ? "/start" : "/one-dsd/workplace");
}
