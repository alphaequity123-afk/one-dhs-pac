import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {WorkplaceProgram} from "../components/workplace-program";
describe("native division program destinations",()=>{
 it.each([["amplify",undefined,"Amplify Equity"],["amplify","gatherings","Gathering ideas"],["amplify","mentoring","Mentoring and peer learning"],["amplify","materials","Resources for a conversation"],["team",undefined,"One DSD Team"]] as const)("shows the intended program content for %s/%s",(program,view,title)=>{
  const html=renderToStaticMarkup(WorkplaceProgram({program,view}));
  expect(html).toContain(title);expect(html).toContain("Disability Services Division");
  expect(html).toContain("Current invitations, membership and meeting arrangements are not published");
  expect(html).toContain('href="/one-dsd/workplace"');expect(html).not.toContain('href="/start"');
 });
});
