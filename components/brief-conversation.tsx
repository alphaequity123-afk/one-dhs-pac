import { Today, AccessPractice } from "./community-life";
import guidanceVoices from "@/data/community-guidance-voices.json";
import research from "@/data/disability-conversations.json";
import communities from "@/data/community-contributions.json";
import { ConversationPlayer } from "@/components/conversation-player";
import styles from "./community-lesson.module.css";

const scopes: Record<string, string> = {
  MN: "Minnesota perspectives",
  US: "U.S. research",
  INT: "Research outside the United States",
  MIX: "Perspectives from different settings",
  TR: "Individual experiences and Tribal guidance",
};

function FurtherReading({ links }: { links: string[][] }) {
  return <ul className={styles.references}>{links.map(([label, href]) =>
    <li key={href}><a href={href}>{label}</a></li>
  )}</ul>;
}

export function CommunityContributions({ slug }: { slug: string }) {
  const id = slug.replace(/^community-/, "");
  if (!Object.hasOwn(communities, id)) return null;

  const entry = communities[id as keyof typeof communities];
  const { label, href, note } = entry.feature;
  const narration = guidanceVoices[id as keyof typeof guidanceVoices];
  const links = entry.links.filter(([, url]) => url !== href);
  return <section id="community-life" className={styles.localLife} aria-labelledby="community-life-heading">
    <h3 id="community-life-heading">{entry.title}</h3>
    <div className={styles.invitation}>
      <div><p><a href={href}>{label}</a></p><p>{note}</p></div>
      <ConversationPlayer key={id} heading="community-life-heading" {...narration} />
    </div>
    <Today id={id} />
    <details className={styles.read}>
      <summary>More about this community</summary>
      <p>{entry.body}</p>
      <FurtherReading links={links} />
    </details>
  </section>;
}

export function DisabilityConversation({ slug }: { slug: string }) {
  const id = slug.replace(/^community-/, "");
  if (!Object.hasOwn(research.briefs, id)) return null;
  const item = research.briefs[id as keyof typeof research.briefs];
  const supports: Record<string, string[]> = research.supports;
  return <section id="disability" className={styles.conversation} aria-labelledby="disability-heading">
    <div className={styles.invitation}>
      <div>
        <h2 id="disability-heading">A conversation about disability</h2>
        <p>{item.intro}</p>
      </div>
      <ConversationPlayer key={id} src={item.narration.src} cues={item.narration.cues} />
    </div>
    <AccessPractice id={id} />
    <details className={styles.read} id="disability-perspectives">
      <summary>{item.kind === "TR" ? item.title : "Attitudes and experiences · " + item.title}</summary>
      <h3>{scopes[item.kind]}</h3>
      {item.accounts.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      <h3>What the evidence can tell you</h3>
      <p>{item.limits}</p>
      <FurtherReading links={item.reading} />
    </details>
    <div className={styles.practical}>
      <h3>{id === "tribal-nations" ? "Before making a recommendation" : "A question to try"}</h3>
      <p>“{item.ask}”</p>
      <p>{item.act}</p>
    </div>
    <details id="disability-support" className={styles.read}>
      <summary>Disability services and support in Minnesota</summary>
      <ul className={styles.supportList}>{item.help.map(key => {
        const [label, href, description] = supports[key];
        return <li key={key}><a href={href}>{label}</a><span>{description}</span></li>;
      })}<li><a href="https://mentalhealthmn.org/what-we-do/peer-support/">Mental Health Minnesota · Peer support</a><span>A free, confidential place to talk with a peer about everyday mental health concerns.</span></li></ul>
    </details>
  </section>;
}

