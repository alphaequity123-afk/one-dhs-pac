import { AMPLIFY_GUIDE_IDS, amplifyGuide } from "@/lib/amplify/guides";
import { WORKPLACE_FEATURES } from "@/lib/workplace/evidence";
import {
  amplifyActivities, teamActivities, amplifyPath, insidePath, teamPath, toolkitPath,
  type Activity,
} from "@/lib/workplace/activities";
import { Bookshelf } from "./bookshelf";
import { ColleagueDraft } from "./colleague-draft";
import "./workplace-program.css";

type Choice = [string, string, string];
type LinkPair = [string, string];
type Guide = { title: string; intro: string; example: string; links: LinkPair[] };
const workplace = "/one-dsd/workplace";
const practice = workplace + "/practice";
const choices: Choice[] = [
  ["Start a book club", "Choose a book and a 30-minute discussion guide, or bring your own reading.", amplifyPath + "/book-club"],
  ["Host a conversation", "Bring a question to colleagues in other sections. Set aside 20 minutes.", amplifyPath + "/discussion"],
  ["Learn with a colleague", "Find a way to share a skill or think through a work question together.", amplifyPath + "/mentoring"],
  ["More ways to gather", "Plan a casual get-together, invite a co-host or explore a shared interest.", amplifyPath + "/gatherings"],
];

const guides: Record<string, Guide> = {
  gatherings: {
    title: "Gathering ideas",
    intro: "A gathering can be as simple as a break with colleagues you rarely see. Pick a topic you’re curious about and invite someone from another section.",
    example: "“I’d love to hear about a small change that made your day easier. Would you like to join me over lunch? You’re welcome to just listen.”",
    links: [
      ["Practice a workplace situation together", practice],
      ["Explore a shared interest", workplace + "/explore"],
      ["Talk about everyday assumptions", workplace + "/water-we-swim-in"],
    ],
  },
  mentoring: {
    title: "Mentoring and peer learning",
    intro: "Think of someone whose approach you’d like to understand. Ask for one short conversation and offer something you could share in return.",
    example: "“I’ve noticed how you make room for quieter voices in meetings. Could we spend 15 minutes talking through an agenda? I’d be glad to share how I gather written comments.”",
    links: [
      ["Practice supporting a colleague’s growth", practice + "#promotion"],
      ["Work through a project question", workplace + "/project-practice"],
      ["Look for mentoring resources", "/library?q=mentoring"],
    ],
  },
  materials: {
    title: "Resources for a conversation",
    intro: "Pick a familiar moment at work. Give people a chance to think, speak or write about what they would change.",
    example: "“When you make a suggestion, what kind of response helps you know someone considered it?”",
    links: [
      ["Use a 20-minute discussion guide", amplifyPath + "/discussion"],
      ["Choose a team activity", "/learn/leadership/team-kits"],
      ["Practice responding to staff ideas", practice + "#employee-voice"],
      ["Prepare to listen and follow up", teamPath + "/listening"],
      ["Explore workplace resources", workplace],
      ["Try a project practice tool", workplace + "/project-practice"],
    ],
  },
};
export const amplifyViews = [...Object.keys(guides), ...Object.keys(amplifyActivities)];

function Choices({ items }: { items: Choice[] }) {
  return <ul className="colleague-choices">{items.map(([title, body, href]) =>
    <li key={href}><a href={href}>{title}</a><p>{body}</p></li>
  )}</ul>;
}

function Links({ title, items }: { title: string; items: LinkPair[] }) {
  return <section className="colleague-links"><h2>{title}</h2>
    <ul>{items.map(([text, url]) => <li key={url}><a href={url}>{text}</a></li>)}</ul>
  </section>;
}

function ActivityPage({ item }: { item: Activity }) {
  return <>
    <header><h1>{item.title}</h1><p>{item.intro}</p></header>
    {item === amplifyActivities["book-club"] && <Bookshelf/>}
    <div className="colleague-columns">
      <section>
        <div className="colleague-example"><h2>One example</h2><p>{item.example}</p></div>
        <h2>{item.guide}</h2>
        <ol className="colleague-steps">{item.steps.map(([label, body]) =>
          <li key={body} id={label === "Stay interviews" ? "stay-and-exit" : undefined}><strong>{label}</strong> {body}</li>
        )}</ol>
      </section>
      <ColleagueDraft key={item.draft} title={item.draft} fields={item.fields}/>
    </div>
    <Links title="Keep exploring" items={item.next}/>
  </>;
}

function Team() {
  return <>
    <header className="colleague-intro">
      <div>
        <h1>One DSD Team</h1>
        <p>{WORKPLACE_FEATURES[1].summary}</p>
        <a className="colleague-action" href="#bring-an-idea">Bring an idea to your section</a>
      </div>
      <img src="/essentials/board.avif" srcSet="/essentials/board.avif 888w, /essentials/board-1776.avif 1776w" sizes="(max-width: 49rem) 95vw, 500px" width="720" height="480" alt=""/>
    </header>
    <section id="bring-an-idea" tabIndex={-1} className="colleague-invite">
      <div>
        <h2>What would you like to change?</h2>
        <p>Talk with your section’s One DSD Team representative. You can start with something you’ve noticed about a job opportunity, a team practice or how someone gets a service.</p>
        <p>Agree on what your representative can share, who can help and when you’ll hear back. Ask what changed, or what’s still open and why.</p>
        <a href={amplifyPath + "/ideas"}>Put your idea into words</a>
      </div>
      <div className="colleague-example">
        <h3>One way to ask</h3>
        <p>“Some of us hear about projects after the lead has been chosen. Could we share openings with everyone at the same time? Can we check back at our next section meeting?”</p>
      </div>
    </section>
    <section>
      <h2>For One DSD Team members</h2>
      <p>Choose the guide that fits what your section needs today.</p>
      <Choices items={[
        ["Listen to your section", "Explore what helps people stay and grow, and where colleagues see barriers.", teamPath + "/listening"],
        ["Recommend a change", "Compare options for a workplace practice, a policy or access to a service.", teamPath + "/recommendation"],
        ["Lead a short practice session", "Build a 15-minute activity around a decision colleagues make at work.", teamPath + "/training"],
        ["Review a resource", "Check the fit, accessibility and usefulness of a reading or recording.", teamPath + "/resource-selections"],
        ["Share what changed", "Report back to colleagues and prepare an update for the quarter.", teamPath + "/follow-up"],
      ]}/>
    </section>
    <Links title="Related resources" items={[
      ["Read or download the Team overview", "/r/dsd-workplace-team"], ["Equity Analysis Toolkit", toolkitPath], ["Inside DSD", insidePath],
      ["Amplify Equity", amplifyPath], ["Workplace learning", workplace],
    ]}/>
  </>;
}

function Amplify({ guide }: { guide?: Guide }) {
  return <>
    {guide ? <>
      <header><h1>{guide.title}</h1><p>{guide.intro}</p></header>
      <div className="colleague-example"><h2>One way to start</h2><p>{guide.example}</p></div>
      {guide === guides.mentoring && <p>After you try the idea, tell your colleague what you noticed. Decide together if another conversation would be useful.</p>}
    </> : <header className="colleague-intro">
      <div><h1>Amplify Equity</h1><p>{WORKPLACE_FEATURES[0].summary}</p>
        <a className="colleague-action" href={insidePath}>Visit Inside DSD</a></div>
      <img src="/essentials/meeting.avif" width="720" height="480" alt=""/>
    </header>}
    {(!guide || guide === guides.gatherings) && <section>
      <h2>Ways to take part</h2>
      <Choices items={guide ? choices.slice(0, 3) : choices}/>
    </section>}
    {guide && <Links title="Ideas to try" items={guide.links}/>}
    <section className="colleague-invite">
      <div><h2>Bring someone in</h2>
        <p>You can host once, share the lead or come to listen. If you’d like help choosing a reading or opening a conversation, you can ask an equity professional.</p>
        <a href={amplifyPath + "/inside-item"}>Draft an invitation for Inside DSD</a>
      </div>
      <div><h2>Where the conversation goes</h2>
        <p>A conversation can be enough. If you’d like a question to go further, agree on the wording, who can hear it and how the answer will come back.</p>
        <a href={teamPath}>Meet the One DSD Team</a>
      </div>
    </section>
    <Links title="More from Amplify Equity" items={[
      ["Read or download the Amplify overview", "/r/dsd-workplace-amplify"],
      ...AMPLIFY_GUIDE_IDS.map((id): LinkPair => [amplifyGuide(id).title, amplifyPath + "/" + id]),
      ...(guide === guides.materials ? [] : [[guides.materials.title, amplifyPath + "/materials"] as LinkPair]),
      ...(!guide ? [["Practice a workplace situation", practice] as LinkPair] : [["Visit Inside DSD", insidePath] as LinkPair]),
    ]}/>
  </>;
}

export function WorkplaceProgram({ program, view }: { program: "amplify" | "team"; view?: string }) {
  const team = program === "team";
  const feature = WORKPLACE_FEATURES[team ? 1 : 0];
  const activities = team ? teamActivities : amplifyActivities;
  const activity = view && Object.hasOwn(activities, view) ? activities[view] : undefined;
  const guide = view && !team && Object.hasOwn(guides, view) ? guides[view] : undefined;
  return <div className="shell colleague-page">
    <nav aria-label="Breadcrumb"><a href={workplace}>One DSD Workplace</a>
      {view && <><span aria-hidden="true">›</span><a href={feature.path}>{feature.title}</a></>}
    </nav>
    <p className="colleague-kicker">Disability Services Division</p>
    {activity ? <ActivityPage item={activity}/> : team ? <Team/> : <Amplify guide={guide}/>}
    {view && <p className="colleague-back"><a href={feature.path}>Back to {feature.title}</a></p>}
  </div>;
}
