import Link from "next/link";
import examples from "@/data/featured-communities.json";

export function CommunityService({ slug }: { slug: string }) {
  const id = slug.replace(/^community-/, "");
  if (!Object.prototype.hasOwnProperty.call(examples, id)) return null;
  const entry = examples[id as keyof typeof examples];
  return <details className="transcript" id="service-example">
    <summary>Service example · {entry.reason}</summary>
    <div className="reading">
      <h2>{entry.heading}</h2>
      <p><strong>Practice case · fictional</strong> {entry.decision}</p>
      <h3>Minnesota context</h3>
      <p>{entry.context}</p>
      <h3>What could change?</h3>
      <p>{entry.act}</p>
      <h3>How would you know it helped?</h3>
      <p>{entry.measure}</p>
      <h3>Explore the evidence</h3>
      <ul>{entry.links.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
      <p><Link href="/access-and-support#language">Language assistance</Link> · <Link href="/practice/clas">Plan for communication access</Link> · <Link href="/community-briefs#directory">Explore more briefs</Link></p>
    </div>
  </details>;
}