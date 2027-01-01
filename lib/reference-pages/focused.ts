import review from "../learning/dsd-review.json";
import type { Block, ReferenceDoc } from "./types";

type Path = [string, string, string, [string,string][]];
const paths: Record<string, Path> = {
  "policy-data-decisions": ["Understanding disparities in disability services", "dc-l31-", "Start with a question about access. Imagine 100 people request support and 80 receive it. Of those 80, 60 say it helped. That’s 75% of recipients and 60% of those who requested support. Which group is missing from a survey of recipients alone? Compare access and outcomes separately, including differences by disability, race and gender where privacy allows.", [
    ["dc-s94-", "Home and community-based services · Read historical findings alongside the years, populations and service definitions they describe. Ask people excluded from the original data what has changed before drawing conclusions about access today."]
  ]],
  "disability-access": ["Respectful disability communication", "di-language-", "Ask how the participant wants to be addressed and whether assistance would help. Give them time to answer directly, including when an interpreter or support person is present.", [
    ["dc-s11-", "Minnesota disability history · When a reform expanded services, who gained a voice in deciding how they worked? Compare opportunities to speak with actual authority to decide."],
    ["ipe-19-", "Public institutions · Examine how racism and ableism shaped who was placed in institutions. Consider whose experience is missing when only agency records tell the story."],
    ["dc-s13-", "Choosing words · Follow the person’s preference for identity-first or person-first language. If disability is irrelevant to the decision, leave it out."],
    ["dc-s14-", "At a meeting · Speak to the participant. Ask before moving a mobility aid or offering assistance. Respect a declined offer and check whether the person could contribute."]
  ]],
  "services-choice-system": ["Community participation", "dc-s24-", "A community address alone tells little about choice. Ask which activities the person wants to join, what support makes that possible and whether they actually took part.", [
    ["dc-s27-", "Dignity of risk · Someone wants to travel independently. Ask which risks concern them and which safeguards would let the trip go ahead."],
    ["dc-s28-", "Supported decisions · A trusted person helps compare routes. Check who the traveler wants involved and who makes the final choice."],
    ["dc-s23-", "Background · Minnesota’s Olmstead Plan connects community integration with meaningful choice. A person may live in the community and still have no practical way to see friends or choose a schedule. Ask what options are actually available."]
  ]],
  "culture-language": ["Write a notice someone can use", "dc-s56-", "Keep required conditions and deadlines intact. Check whether the person can find the action, understand it and respond in their preferred language and an accessible format.", [
    ["dc-s57-", "Easy Read · Ask whether pictures help explain each action. Check whether the person can follow the sequence independently or with the support they choose."],
    ["disability-and-language", "Language and disability · A parent needs both interpretation and an accessible document. Confirm the language, format and timing together so the parent can participate in the decision."],
    ["dc-s55-", "Plain language · Lead with who needs to do what and by when. Replace “documentation is required” with a specific request, a date and a usable way to reply."],
    ["dc-s58-", "Program terms · Give the full name and explain the practical effect. For example, an assessment is a conversation about support needs. An assessment appointment alone does not confirm that services will start."],
    ["plain-language-in-human-services", "Try it · Read a notice aloud. Can someone tell what to send and how to get help? Ask about translation, interpreting and accessible formats separately."]
  ]]
};

export function focusedCollection(source: ReferenceDoc, id: string): ReferenceDoc {
  if (!Object.hasOwn(paths,id)) return source;
  const [title, main, purpose, parts] = paths[id];
  const doc = structuredClone(source);
  const targets = [main,...parts.map(([key])=>key)];
  const links = new Map<string,{href:string;text:string}>();
  function trim(blocks: Block[]) {
    for (const b of blocks) {
      if (b.t==="ul") b.items=b.items.filter(item=>{
        if (!("c" in item) || item.c.length!==1) return true;
        const a=item.c[0];
        if(typeof a==="string" || !("href" in a)) return true;
        const k=targets.find(key=>a.href.startsWith("/courses/"+key));
        if(!k) return true;
        links.set(k,a);
        return false;
      });
      if(b.t==="g"||b.t==="details"){
        trim(b.b);
        if(b.t==="details" && b.b.length===1 && b.b[0].t==="ul" && typeof b.s[0]==="string"){
          b.s[0]=b.s[0].replace(/: \d+$/,": "+b.b[0].items.length);
        }
      }
    }
  }
  trim(doc.blocks);
  if(id==="policy-data-decisions") links.set(main,{href:"/r/dc-l31-understanding-disparities-in-disability-services",text:title});
  if(links.size!==targets.length) return source;
  const header=doc.blocks[1];
  if(header.t!=="g"||header.tag!=="header") return source;
  header.b=header.b.filter(b=>b.t!=="p"||!String(b.c[0]).startsWith("Start with any course below"));
  const section=doc.blocks[2];
  if(section.t!=="g"||section.b[1]?.t!=="ul") return source;
  const others=section.b[1];
  section.b=[section.b[0],{t:"p",c:[{...links.get(main)!,text:title}]},{t:"p",c:[purpose]},
    {t:"details",s:[id==="disability-access" ? "History and communication examples" : id==="services-choice-system" ? "Choice, risk and the Olmstead Plan" : id==="policy-data-decisions" ? "Apply this to HCBS access" : "Accessible formats and writing examples"],b:parts.map(([k,copy]):Block=>({t:"p",c:[copy," ",{...links.get(k)!,text:"More on "+links.get(k)!.text}]}))},
    {t:"details",s:["Other starting points ("+others.items.length+")"],b:[others]}];
  return doc;
}

export function reviewedCollection(source: ReferenceDoc) {
  const doc = structuredClone(source);
  const byLink = new Map(review.flatMap(row=>[row.legacy,"/r/"+row.slug].map(url=>[url,row] as const)));
  function visit(blocks:Block[]) {
    for(const block of blocks){
      if(block.t==="g" || block.t==="details"){
        visit(block.b);
        const first=block.b[0];
        if(block.t==="details" && first?.t==="ul" && typeof block.s[0]==="string")
          block.s[0]=block.s[0].replace(/\d+(?=\)?$)/,String(first.items.length));
      }
      if(block.t!=="ul") continue;
      const seen=new Set<string>();
      block.items=block.items.filter(item=>{
        if(!("c" in item) || item.c.length!==1) return true;
        const link=item.c[0];
        if(typeof link==="string" || !("href" in link))return true;
        const row=byLink.get(link.href);
        if(row?.target && row.action!=="Read only"){link.href="/r/"+row.target;link.text=row.name;}
        else if(row) link.text="Reading · "+row.title;
        const key=link.href.replace(/^\/courses\//,"/r/");
        if(seen.has(key))return false;
        seen.add(key);
        return true;
      });
    }
  }
  visit(doc.blocks);
  return doc;
}
