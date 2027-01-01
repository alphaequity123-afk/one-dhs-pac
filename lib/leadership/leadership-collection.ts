import goals from "@/data/equity-toolkit/equity-goals.json";
import tracks from "@/data/dsd-orientation.json";
import films from "@/data/leadership-discussions.json";
import { practiceByGoal } from "@/lib/elearning/goal-practice";

export const leadershipHome = "/learn/leadership?full=1";
export const leadershipGoals = [
  { slug:"eliminate-disparities", theme:"Who is missing from the wait time report?", tool:"Review a service barrier", href:"/equity-review",
    prompt:"Before we act on this average, can we see who is still waiting?", decision:"Ask for open referrals alongside completed ones. Include people still waiting when you decide where to direct staff time." },
  { slug:"community-engagement", theme:"When can a community still shape the decision?", tool:"Prepare a community conversation", href:"/minnesota-communities/prepare",
    prompt:"What part of the proposal is still open, and how can people influence it?", decision:"Build a response period into the approval schedule. Offer a way to contribute after the meeting in the person’s preferred language and format." },
  { slug:"hiring-and-retention", theme:"How do people hear about opportunities to grow?", tool:"Explore hiring and retention", href:"/learn/hiring-and-belonging",
    prompt:"What would you like to do more of here? What could help you stay?", decision:"In a stay interview, ask what makes work worthwhile and what might prompt someone to leave. Offer a concrete opportunity and agree on a day to revisit it." },
  { slug:"learning-and-development", theme:"How can a team practice before a difficult conversation?", tool:"Choose a team discussion kit", href:"/learn/leadership/team-kits",
    prompt:"How would we ask a person which decisions they want help with?", decision:"Protect time for colleagues to try a conversation privately. Switch roles, invite feedback and let each person choose how to practice again." },
  { slug:"contracts-and-procurement", theme:"Who can bid, and who can use what we buy?", tool:"Explore contracts and grants", href:"/work/contracts-and-grants",
    prompt:"How will we know both that suppliers could compete and that people could use the service?", decision:"Work with procurement partners on outreach to disability-owned businesses. Separately, decide how a supplier can demonstrate an accessible transaction from start to confirmation." },
  { slug:"communication-and-accessibility", theme:"Can someone tell that their request arrived?", tool:"Explore language and access standards", href:"/practice/clas",
    prompt:"Can a person find the deadline, respond and confirm that we received the document?", decision:"Bring the translation, policy and document teams together. Test a fictional notice with people who use the language and format, including assistive technology." },
].map((item,i) => {
  const index=i+1;
  return {...item,index, title:goals.goals[i].title, film:films[i], practice:practiceByGoal[item.slug],
    duration:Number(tracks[index].caps.at(-1)![1]), path:"/learn/leadership/goals/"+item.slug};
});

export function lengthLabel(seconds:number) {
  const t=Math.round(seconds);
  return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
}
