import { DEFERENCE, type CommunityLink } from "@/lib/intercultural-curriculum/curriculum";

/** Community and place briefs offered with the curriculum, each with a question to take into the work. */
export function Communities({ items }: { items: CommunityLink[] }) {
  if (!items.length) return null;
  return <section aria-labelledby="community-list"><h2 id="community-list">Explore community and place briefs</h2>
    <p>Choose what is useful for your work. A brief can help you prepare questions; it cannot tell you what a person needs or prefers.</p>
    <details><summary>See available briefs ({items.length})</summary><ul>{items.map(item => <li key={item.id}>
      <a href={item.href}>{item.title}</a><p>{item.prompt}</p>
      {item.standingTribalDeference && <p>{DEFERENCE}</p>}
    </li>)}</ul></details>
  </section>;
}
