import { readFileSync } from "node:fs";
import { join } from "node:path";
import material from "@/data/life-today.json";
import { CommunityLesson as Player } from "./community-lesson";
import styles from "./community-lesson.module.css";
import type { ComponentProps } from "react";

type Entry = (typeof material)[keyof typeof material];
type Block = { label:string; kind:string; words:string[] };
type Chapter = { title:string; units:Block[]; options:string[][]; links:string[][] };
type Reading = { subtitle:string; chapters:Chapter[]; background:Block[] };

function Links({ links }: {links:string[][]}) {
  return <ul className={styles.references}>{links.map(([label,url]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>;
}
function entry(id:string): Entry|undefined {
  return Object.hasOwn(material,id) ? material[id as keyof typeof material] : undefined;
}
export function Today({id}:{id:string}) {
  const value=entry(id);
  if (!value) return null;
  return <details className={styles.read} id="life-today">
    <summary>{value.headline}</summary>
    <p>{value.today}</p>
    <Links links={value.refs}/>
    <p><a href="#access-in-practice">Try a decision about access</a></p>
  </details>;
}
export function AccessPractice({id}:{id:string}) {
  const value=entry(id);
  if (!value) return null;
  return <details className={styles.read} id="access-in-practice">
    <summary>Everyday access · {value.headline}</summary>
    <p>{value.today}</p>
    <h3>Imagine this situation</h3>
    <p>{value.scene}</p>
    <details>
      <summary>What could change?</summary>
      <p>{value.action}</p><p>{value.check}</p>
    </details>
    <details>
      <summary>{value.compare}</summary>
      <p><strong>{value.peerTitle}</strong></p>
      <p>{entry(value.peer)?.scene}</p><p>{value.contrast}</p>
      <a href={"/minnesota-communities/"+value.peer+"#access-in-practice"}>Read the example in {value.peerTitle}</a>
    </details>
    <h3>Learn more</h3>
    <Links links={value.refs}/>
  </details>;
}
function Passage({unit}:{unit:Block}) {
  return <div>{unit.kind!=="story"&&<h4>{unit.label}</h4>}{unit.words.map((s,i)=><p key={i}>{s}</p>)}</div>;
}
function ReadingGuide({id}:{id:string}) {
  const value=entry(id);
  if(!value?.reading) return null;
  const book=JSON.parse(readFileSync(join(process.cwd(),"data","extended-reading",value.id+".json"),"utf8")) as Reading;
  return <details id="extended-reading" className={styles.read}>
    <summary>Read the longer story · {book.subtitle}</summary>
    <p>Follow a fictional story through six decisions. Each chapter brings in community accounts and sources. The short audio practice below has its own script.</p>
    {book.chapters.map((c,i)=>
      <details key={i} id={"reading-chapter-"+(i+1)}>
        <summary><span>{i+1}</span>{c.title}</summary>
        {c.units.map((u,n)=>u.kind==="response"?<div key={n}>
          {c.options.map(([option,feedback],j)=><details key={j}><summary>{option}</summary><p>{feedback}</p></details>)}
          <details><summary>Consider one response</summary>{u.words.map((s,k)=><p key={k}>{s}</p>)}</details>
        </div>:<Passage unit={u} key={n}/>)}
        {c.links.length>0&&<details><summary>Sources for this chapter</summary><Links links={c.links}/></details>}
        {i<5&&<a href={"#reading-chapter-"+(i+2)}>Continue to {book.chapters[i+1].title}</a>}
      </details>)}
    {book.background.length>0&&<details><summary>Historical background</summary>
      {book.background.map((u,i)=><Passage unit={u} key={i}/>)}<Links links={book.chapters[0].links}/>
    </details>}
    <a href="#access-in-practice">Explore disability and everyday life</a>
  </details>;
}
export function CommunityLesson(props:ComponentProps<typeof Player>) {
  return <><ReadingGuide id={props.slug.replace(/^community-/,"")}/><Player {...props}/></>;
}
