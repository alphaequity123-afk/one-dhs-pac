import {historyUrl,manualUrl,mn,policyUrl,stateGuide,walk} from "./teaching";
export function Orientation({dsd}:{dsd:boolean}){
 return <section className="ea-intro" id="purpose" aria-labelledby="purpose-title">
  <h2 id="purpose-title">What can still change?</h2>
  <p>Equity analysis is a way to examine a decision while you can still shape it. Who will benefit? Who may face a barrier? What would you change after hearing from them and looking at the evidence?</p>
  <p>{dsd?"In Disability Services, a funding formula can influence whether people get the home and community-based supports they choose. A service authorization alone tells you little about when support begins.":"At DHS, a budget assumption can change whether an interpreter is available. A line in a grant notice can decide which organizations get to compete."} This is where workplace decisions reach people who use services.</p>
  <details><summary>Why Minnesota and DHS use equity analysis</summary>
   <p>In 2015, Minnesota’s Cultural and Ethnic Communities Leadership Council brought recommendations to DHS after examining disparities across the agency. Those recommendations helped shape the original DHS equity policy, approved in 2017. The work includes how employees experience the workplace and how Minnesotans experience services.</p>
   <p><a href={historyUrl}>Read the Council’s account on page 20</a></p>
   <p>Minnesota’s Office of Inclusion and Office of Equity, Opportunity, and Accessibility developed the statewide tool. It gives agencies a common way to examine the impact of proposals, listen to affected communities and recommend changes. <a href={manualUrl}>How the state tool was developed</a></p>
   <p><strong>How the guides fit together</strong></p>
   <p>The state guide groups its questions under seven criteria. The DHS course organizes practice into six steps. For example, the state guide discusses partner engagement before data. The course introduces data first. You can return to either when new information changes the decision.</p>
   <p><a href={mn+"#page=4"}>State tool and questions (PDF)</a> · <a href={stateGuide}>State step-by-step guide (PDF)</a></p>
  </details>
  <details id="requirements"><summary>When does DHS require equity analysis?</summary>
   <p><strong>All DHS employees.</strong> The DHS Equity Policy asks every employee to examine the effect of daily work on staff and the people DHS serves. Employees must use the toolkit in agency work, including planning, group decisions and actions that require leadership approval. Agreements may also extend responsibilities to vendors, contractors, grantees and volunteers. <a href={policyUrl+"#page=1"}>Who the policy covers</a></p>
   <p><strong>When a formal review is required.</strong> If an action will have lasting effects and is scheduled for approval by a supervisor, manager, director or commissioner-level leader, a formal equity analysis must accompany it. For example, a long-term change to program funding going to a director meets both conditions. Use the current guidance before choosing the review. <a href={policyUrl+"#page=3"}>Review requirements on page 3</a></p>
   <p><strong>Which document belongs with the decision?</strong> Consult the current DHS Equity Analysis Toolkit User Guide on the DHS Equity, Diversity and Inclusion InfoLink page. It guides use of the DHS Equity Analysis and Equity Scan. An area may also have a customized tool developed with an equity director. Confirm the appropriate approach with your area. A short deadline alone doesn’t answer that question.</p>
   <p>This site is for voluntary practice. Use the approved process for your actual review. DHS separately assigns and records annual training. The policy states that failure to comply may result in discipline up to and including termination. <a href={policyUrl+"#page=5"}>Training and accountability on page 5</a></p>
  </details>

  <details><summary>How does a Scan differ from a full analysis?</summary>
   <p>The full practice worksheet separates the evidence, community input, tradeoffs, costs and follow-up into detailed questions. The adapted practice Scan asks you to summarize the same reasoning in six responses. Shorter answers still need evidence and a way to address uncertainty.</p>
   <p>For a grant, a brief response might say that first-time applicants completed the draft at a lower rate. The detailed analysis should show who started, who finished, which rule excludes applicants and which explanation still needs testing. Either format should make clear what you recommend and why.</p>
   <a href={walk+"?case=grants&mode=scan"}>Practice a Scan with a grant proposal</a>
  </details>
 </section>;
}
