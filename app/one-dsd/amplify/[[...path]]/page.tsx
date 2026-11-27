import {notFound} from "next/navigation";
import {WorkplaceProgram,amplifyViews} from "@/components/workplace-program";
import "../../workplace/workplace.css";
export const metadata={title:"Amplify Equity | One DSD Workplace"};
export default async function AmplifyPage({params}:{params:Promise<{path?:string[]}>}) {
 const {path=[]}=await params;if(path.length>1||(path[0]&&!amplifyViews.includes(path[0])))notFound();
 return <WorkplaceProgram program="amplify" view={path[0]}/>;
}
