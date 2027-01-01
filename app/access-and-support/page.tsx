import Link from "next/link";
import styles from "./support.module.css";
import sources from "./sources.json";

export const metadata = {
  title: "Language access, equal opportunity and conflict support",
  description: "Find an interpreter, ask for an accommodation, report a concern or get help with a difficult workplace conversation.",
};

export default function Support() {
  return <article className={`shell ${styles.support}`}>
    <p className="crumbs"><Link href="/">Home</Link> / Access and support</p>
    <h1>Language access and workplace support</h1>
    <p className={styles.lead}>What would help someone take part? Start with the immediate need. A person might want an interpreter, a document they can read with a screen reader, or both.</p>
    <nav aria-label="Find the right help" className={styles.links}>
      <a href="#language">Language assistance</a><a href="#equal">Equal Opportunity and Access</a>
      <a href="#digital">Digital accessibility</a><a href="#conflict">Conflict and dispute resolution</a>
    </nav>
    <p className={styles.note}>This guide connects you with offices. It collects no requests or reports. Use the appropriate official channel for personal or case information.</p>

    <section id="language">
      <h2>Language assistance</h2>
      <p>Ask the program or worker handling the service for a qualified interpreter, help understanding a letter, or a translated document. Tell them the language you prefer for speaking and for reading. You can ask for help even if your language is missing from a menu.</p>
      <div className={styles.contact}>
        <h3>DHS Limited English Proficiency (LEP) program</h3>
        <p>For questions about language access plans, barriers or LEP responsibilities, DHS guidance lists Alejandro Maldonado as the LEP coordinator. Arrange individual appointments through the program providing the service.</p>
        <p><a href="tel:+16514314018">651-431-4018</a> · <a href="mailto:alejandro.maldonado@state.mn.us">alejandro.maldonado@state.mn.us</a></p>
        <p><a href={sources.lep}>DHS language plan and coordinator listing</a> · <a href={sources.county}>2026 county plan, p. 23</a></p>
      </div>
      <h3>When someone has a deadline</h3>
      <p>A person understands spoken English and wants to read a renewal letter in another language. Ask which part they want help with today. Arrange qualified help through the program’s approved process, confirm the deadline with the office that issued the notice and agree on how they will receive the next document. Check that it arrived in a usable form.</p>
      <p>Interpretation helps people communicate in real time. Translation makes written information available in another language. A translated letter may still need large print or a screen reader. Ask about these needs separately.</p>
      <details>
        <summary>What older Minnesotans reported about language access</summary>
        <p>In the state’s survey of people 65 and older receiving Elderly Waiver, Alternative Care or State Plan Home Care, 81% of respondents in state fiscal year 2024 said information reached them in their preferred language. In 2026, 65% did. These results cover the surveyed groups. They do not explain why the share changed.</p>
        <p>Pick one notice. Check which language the person asked for, what actually reached them, and whether they had time to act. A translation order only answers part of that question.</p>
        <p><a href={sources.experience}>Minnesota Comprehensive Aging Survey, pages 69–70</a></p>
      </details>
      <details>
        <summary>Plan a meeting or review a notice with CLAS</summary>
        <p>The National Culturally and Linguistically Appropriate Services (CLAS) Standards give a practical way to check the whole experience.</p>
        <ol start={5}>
          <li>Offer qualified help promptly and at no cost to the person. Build time and cost into the meeting plan.</li>
          <li>Explain the offer in writing and aloud, in a language the person understands. Include a way to accept.</li>
          <li>Confirm interpreter qualifications and the language or dialect requested. Avoid relying on children or untrained helpers.</li>
          <li>Test the letter, signs and online materials with readers. Can they find the action, deadline and help option?</li>
        </ol>
        <p>Standard 14 extends these questions to grievances. Could someone raise a concern and receive a response in their preferred language?</p>
        <p><a href={sources.clas}>National CLAS Standards</a> · <a href={sources.notice}>DHS publication guidance</a> · <a href={sources.plan}>Example of a multilingual notice</a></p>
      </details>
      <p><Link href="/learn/clas/curriculum">Learn the CLAS standards</Link> · <Link href="/practice/clas">Review a service with the CLAS worksheet</Link></p>
    </section>

    <section id="equal">
      <h2>DHS Equal Opportunity and Access Division</h2>
      <p>For help finding the right process, contact Equal Opportunity and Access at <a href="tel:+16514313040">651-431-3040</a> or use your preferred relay service. For general questions use <a href="mailto:dhs.equalopportunity@state.mn.us">dhs.equalopportunity@state.mn.us</a>.</p>
      <h3>Discrimination, harassment or retaliation at work</h3>
      <p>Report the concern promptly to Equal Opportunity and Access or a supervisor. If the concern involves that supervisor, contact the division directly or go to the next manager. You can file a formal complaint without first trying an informal conversation.</p>
      <p className={styles.contact}><strong>Supervisors</strong> must promptly refer these complaints to Equal Opportunity and Access. Do not wait for a coaching session or a facilitated conversation.</p>
      <p><a href={sources.form}>DHS workplace complaint form</a> · <a href={sources.work}>Reporting, investigation and facilitated conversations</a></p>
      <details>
        <summary>What happens when you raise a concern?</summary>
        <p>The division advises employees and supervisors and evaluates the concern. DHS policy describes consultation with Human Resources when a matter falls outside protected-class discrimination. When an investigation is warranted, Equal Opportunity and Access investigates and recommends action to management.</p>
        <p>Suppose a worker requests a change in meeting format and then reports losing assignments after raising a discrimination concern. Keep the accommodation request moving. Promptly refer the report of possible retaliation through the formal route. Either issue may need attention while a team works on its communication.</p>
        <p><a href={sources.work}>Read the DHS policy, including employee and supervisor responsibilities</a></p>
      </details>
      <h3>Access to a public program</h3>
      <p>For discrimination in service delivery, use the civil rights instructions on the program notice or contact the DHS Civil Rights Coordinator at <a href="tel:+16514313040">651-431-3040</a>. If you also disagree with a decision about benefits, follow the appeal instructions and dates in the decision letter. Keep both matters in view.</p>
      <p><a href={sources.service}>Example of DHS civil rights instructions</a> · <a href="#language">Ask for language assistance</a></p>
      <h3>Job applications and workplace accommodations</h3>
      <p>Tell a supervisor, manager, Human Resources or the ADA coordinator about the barrier and the change you need. You can ask verbally or in writing, including for an interview. The interactive process is a conversation about what would let you participate or perform the job. Send any requested documentation through the designated private channel.</p>
      <p><a href={sources.ada}>DHS reasonable accommodation policy and review options</a></p>
      <h3>Affirmative action and hiring</h3>
      <p>Before a posting goes out, review each minimum qualification against the work. Ask Human Resources and the affirmative action officer how to assess outreach, screening, interviews and retention under the current agency plan. A barrier at the interview stage calls for different work than a gap in outreach.</p>
      <p><a href={sources.aa}>DHS affirmative action roles in the July 2024–June 2026 plan</a> (historical reference)</p>
    </section>

    <section id="digital">
      <h2>MNIT Office of Accessibility</h2>
      <p>Use Minnesota IT Services for digital accessibility standards, training and help finding an agency digital accessibility coordinator. When a document fails, give the reader a usable alternative through the issuing program while the owner fixes the original.</p>
      <p>Try completing a form with a keyboard. Check the reading order, field names and error messages. A translated file needs the same tests. For a public document in another format or for communication support such as a sign language interpreter, contact the office providing the service or meeting. DHS also lists <a href="tel:+18006573739">800-657-3739</a> and preferred relay for <a href={sources.plan}>help with equal access and accessible formats</a>.</p>
      <p><a href={sources.mnit}>Accessible documents and training</a> · <a href={sources.dac}>Find an agency coordinator</a> · <a href={sources.formats}>DHS accessible formats</a></p>
    </section>

    <section id="conflict">
      <h2>Conflict and dispute resolution</h2>
      <h3>When colleagues need help working together</h3>
      <p>If two teams disagree about who owns a handoff, Minnesota Management and Budget’s Employee Assistance Program offers Leadership and Team Dynamics consultation for employees, supervisors, HR, labor relations and union leaders. Ask about coaching or planning a conversation. For a grievance, check the applicable agreement and contact HR or your representative promptly.</p>
      <p><a href={sources.eap}>Leadership and Team Dynamics</a> · <a href="mailto:eap.consultants.mmb@state.mn.us">Contact the consultants</a></p>
      <p>For a possible protected-class complaint, <a href="#equal">use the DHS reporting process</a>. DHS policy also describes when someone can request a facilitated conversation through Equal Opportunity and Access.</p>
      <h3>Office of Collaboration and Dispute Resolution</h3>
      <p>The Minnesota Department of Administration houses this office. It helps public agencies and communities work through difficult public issues, offers conflict skills training and supports community mediation centers through grants. For example, a county, providers and people who use services might need a neutral process to work out how to change transportation routes.</p>
      <p><a href={sources.ocdr}>Explore public policy assistance, training and mediation programs</a> · <a href={sources.law}>Minnesota Statutes, section 16B.361</a></p>
    </section>
    <footer><Link href="/">Home</Link> · <a href="#language">Return to language assistance</a></footer>
  </article>;
}

