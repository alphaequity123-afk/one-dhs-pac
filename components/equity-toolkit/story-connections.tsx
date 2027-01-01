import goals from "@/data/equity-toolkit/equity-goals.json";

const connections = [
  {
    slug: "eliminate-disparities",
    ask: "Whose experience could disappear in the average? Compare who got the result they needed and who is still waiting.",
    examples: "address renewal-policy budget-legislative bill-proof provider-rates budget-cut strategy-goal regional-support shared-approval caseload reassignment pilot-sites handoff expense outage closure backlog eligibility appointment data-evaluation review-results",
  },
  {
    slug: "community-engagement",
    ask: "What could people still change? Invite them in while you have options and tell them what you did with their advice.",
    examples: "strategy-reach meeting-voice committee-agenda committee-report committee-follow engagement partner-input outreach-channel individual-planning oversight",
  },
  {
    slug: "hiring-and-retention",
    ask: "Who gets a chance to grow here? Ask someone new to the team how they found out about an opportunity and what made it possible to take part.",
    examples: "strategy-retain recruit onboard workforce",
  },
  {
    slug: "learning-and-development",
    ask: "Who has had a chance to try this with support? Check in with staff on different shifts after their first attempt.",
    examples: "workshop-time learning-access on-job implementation",
  },
  {
    slug: "contracts-and-procurement",
    ask: "What could a capable partner show you about their work? Consider which requirements help you assess that work and which might exclude someone before you see it.",
    examples: "contracts-grants payment vendor-access",
  },
  {
    slug: "communication-and-accessibility",
    ask: "When does someone actually have what they need to respond? Follow the process with a person who uses a different language or format.",
    examples: "service-design bill-start language-budget shared-team notices routing technology it-funds mobile",
  }
];

export function GoalConnection({example}:{example:string}) {
  const index = connections.findIndex(g=>g.examples.split(" ").includes(example));
  if(index<0) return null;
  const topic = connections[index];
  return <aside className="kit-connection">
    <p>{topic.ask}</p>
    <a href={"/learn/leadership/goals/"+topic.slug}>Explore {goals.goals[index].title}</a>
  </aside>;
}

export function CommunityStory({dsd}:{dsd:boolean}) {
  return <section className="kit-people kit-voices" aria-labelledby="kit-voices-heading">
    <img src="/images/covers/catalog/deaf-community.webp" loading="lazy"
      alt="Two people sign across a table during a small group conversation." width="800" height="450" />
    <div>
      <h2 id="kit-voices-heading">What might a single question miss?</h2>
      <p>A Deaf parent might want an interpreter for a meeting and a recap in the language their family reads at home. One question about the meeting could miss what they need afterward.</p>
      <p>The <a href={dsd?"/minnesota-communities#directory":"/community-briefs#directory"}>Minnesota community briefs</a> can help you prepare. Let the person tell you what would work for them.</p>
      <details>
        <summary>Whose voices are missing?</summary>
        <p>If you always invite the same partners, past racial exclusion can carry into the next decision. Ask who helped build the invitation list, which communities are missing and who can help shape the agenda this time.</p>
        <a href="/learn/racism-and-antiracism">Explore anti-racism in everyday decisions</a>
      </details>
    </div>
  </section>;
}

