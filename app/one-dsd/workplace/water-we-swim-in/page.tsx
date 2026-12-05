import { getPublishedResource } from '@/lib/kb/resources';
import { notFound, redirect } from 'next/navigation';
import { Unavailable } from '@/components/unavailable';
import Link from 'next/link';
import { WATER_TITLE, WATER_SUMMARY, WATER_SECTIONS, WATER_PROMPTS, WATER_DISCUSSION, WATER_SOURCES, WATER_SLUG, waterBody } from '@/lib/workplace/water-reflection';
import '../workplace.css';
export const metadata = {title:WATER_TITLE,description:WATER_SUMMARY};
export const dynamic='force-dynamic';
export default async function WaterReflection() {
  let resource;
  try { resource=await getPublishedResource(WATER_SLUG); } catch { return <Unavailable what="This reflection"/>; }
  if(!resource)notFound();
  if(resource.body!==waterBody()||resource.title!==WATER_TITLE||resource.summary!==WATER_SUMMARY)redirect(`/r/${WATER_SLUG}`);
  return <div className="shell workplace-page water-reflection-page" style={{maxWidth:'80ch'}}>
    <nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> / Reflection</nav>
    <header><p className="meta">Reflection and everyday practice · Staff and leaders</p><h1>{WATER_TITLE}</h1><p className="reading">{WATER_SUMMARY}</p><p>Read at your own pace, use the prompts on their own, or bring one example to a team conversation. No course sequence or submission is required.</p></header>
    <nav aria-label="Reflection sections"><ul><li><a href="#notice">Read the reflection</a></li><li><a href="#prompts">Five practice prompts</a></li><li><a href="#discussion">Optional team conversation</a></li><li><a href="#sources">Sources and context</a></li></ul></nav>
    {WATER_SECTIONS.map(s=><section key={s.id} aria-labelledby={s.id}><h2 id={s.id}>{s.title}</h2>{s.paragraphs.map((p,i)=><p key={i}>{p}</p>)}</section>)}
    <section aria-labelledby="prompts"><h2 id="prompts">Five prompts for everyday practice</h2><ol>{WATER_PROMPTS.map(p=><li key={p}>{p}</li>)}</ol><p>Use these privately. You do not need to enter or submit personal notes.</p></section>
    <section aria-labelledby="discussion"><h2 id="discussion">Optional team conversation: 15–20 minutes</h2><ol>{WATER_DISCUSSION.map(p=><li key={p}>{p}</li>)}</ol></section>
    <section aria-labelledby="sources"><h2 id="sources">Optional sources and context</h2><ul>{WATER_SOURCES.map(s=><li key={s.url}><a href={s.url}>{s.title}</a><p>{s.note}</p></li>)}</ul><p>This program-authored reflection replaces the former six-module course and essay packaging. Original source text is retained in the owner archive for reference and recovery.</p></section>
    <section><h2>Use this with your work</h2><p><Link href={`/ask?q=${encodeURIComponent('Using The Water We Swim In reflection, help me examine a workplace assumption with a fictional example and choose one practical adjustment. Do not diagnose anyone’s cultural orientation.')}`}>Explore a fictional example with Ask</Link></p><p><a href={`/api/downloads/r/${WATER_SLUG}?format=docx`}>Download the reflection and prompts as Word</a> · <a href={`/api/downloads/r/${WATER_SLUG}?format=txt`}>Download as plain text</a></p><p><Link href="/one-dsd/workplace/practice">More everyday workplace practice</Link> · <Link href="/learn/leadership">Leadership resources</Link></p></section>
  </div>;
}
