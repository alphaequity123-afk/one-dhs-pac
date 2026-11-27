import Link from "next/link";
import type { ResourceRow } from "@/lib/kb/resources";
import { ResourceReading } from "./resource-reading";
import { ResourceDownloads } from "./resource-downloads";
export function CurrentPracticeReading({resource,id}:{resource:ResourceRow;id:string}) {
 const paths=[...resource.body.matchAll(/\]\((\/r\/[^)]+)\)/g)].map(match=>match[1]);
 return <section className="explore-tool" id={id} aria-labelledby={`${id}-title`}><h2 id={`${id}-title`}>{resource.title}</h2><p>{resource.summary}</p>
 <ResourceReading paragraphs={resource.body.split(/\n{2,}/)} internalLinks={Object.fromEntries(paths.map(path=>[path,path]))} resourceSlug={resource.slug}/>
 <ResourceDownloads slug={resource.slug} title={resource.title} noun="resource"/><p><Link href={`/r/${resource.slug}`}>Open this resource and its sources</Link></p></section>;
}
