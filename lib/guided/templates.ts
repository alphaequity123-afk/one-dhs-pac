// Drafts are assembled from the user's own entries. The example is only a form-fill option.
export type Fields = Record<string, string>;
type Field = { id: string; label: string; hint: string; example: string };
export type Template = {
  title: string;
  fields: Field[];
  compose: (v: Fields) => string;
  checks: (v: Fields) => string[];
};

type Section = Field & { heading: string };
const field = (id: string, heading: string, label: string, hint: string, example: string): Section =>
  ({ id, heading, label, hint, example });

type Prompt = (v: Fields) => string | false;
// Wording prompts are review questions, never a judgment about a person or a policy determination.
function draft(title: string, sections: Section[], prompts: Prompt[]): Template {
  function entries(v: Fields) {
    return Object.fromEntries(sections.map(({ id }) =>
      [id, typeof v?.[id] === "string" ? v[id].trim() : ""],
    )) as Fields;
  }
  return {
    title,
    fields: sections.map(({ id, label, hint, example }) => ({ id, label, hint, example })),
    compose(v) {
      const data = entries(v);
      return sections.map(({ id, heading }) =>
        data[id] ? heading + "\n" + data[id] : "[" + heading + "]",
      ).join("\n\n");
    },
    checks(v) {
      const data = entries(v);
      const missing = sections.filter(({ id }) => !data[id]).map(({ heading }) => heading.toLowerCase());
      const results: string[] = [];
      if (missing.length) results.push("Add the missing details for " + missing.join(", ") + ".");
      const values = Object.values(data).filter(Boolean);
      if (values.some(value => /\b(?:tbd|tba|todo|placeholder|insert here)\b|\[[^\]]+\]/i.test(value))) {
        results.push("Replace placeholders with confirmed details before you share this draft.");
      }
      for (const prompt of prompts) {
        const suggestion = prompt(data);
        if (suggestion) results.push(suggestion);
      }
      return results;
    },
  };
}

const terms = (v: Fields) => Object.values(v).join("\n");
function longSentence(v: Fields) {
  const lengths = terms(v).split(/[.!?\n]/).map(s => s.trim().split(/\s+/).length);
  const count = lengths.reduce((max, n) => Math.max(max, n), 0);
  return count > 25 && "One sentence has about " + count + " words. Put the action first and move the conditions into a separate sentence.";
}
function jargon(v: Fields) {
  const phrase = terms(v).match(/\b(?:pursuant to|aforementioned|hereby|said (?:document|form)|in the event that|prior to|in accordance with|utilize|designated timeframe)\b/i);
  return !!phrase && "Could you replace “" + phrase[0] + "” with everyday language? Keep any required wording intact.";
}

export const templates: Record<string, Template> = {
  notice: draft("Plain-language notice", [
    field("action", "What to do", "What should the reader do and why?",
      "Start with an action the reader can take. Keep required conditions intact.",
      "Please sign and return the renewal form."),
    field("document", "What to send", "Which document is needed?",
      "Use the exact title on the document. Specify a copy or an original if it matters.",
      "Your signed renewal form."),
    field("deadline", "When it is due", "What is the deadline?",
      "Check the source. Say whether the date refers to sending or receiving the document.",
      "We need to receive your form by May 10."),
    field("method", "How to send it", "How can the reader respond?",
      "Include the destination and any available alternatives.",
      "Mail it in the enclosed return envelope."),
    field("help", "Where to get help", "How can the reader get help?",
      "Give an approved public contact and explain how to ask for another format or language.",
      "For help or another format, call the number at the top of this letter."),
  ], [
    v => /\b(?:(?:requested|required|necessary|appropriate|relevant|applicable) (?:paperwork|documents?|information|materials?)|said paperwork)\b/i.test(terms(v))
      && "Replace the vague request with the name of the form or document people should look for.",
    v => /^(?:the |your )?(?:documents?|paperwork|forms?|materials?|information)[.!]?$/i.test(v.document)
      && "Which document would someone pick up? Include its full title.",
    v => !!v.deadline && !/\d|no (?:due date|deadline)/i.test(v.deadline)
      && "Check whether a specific date or time period applies. Words like “soon” can mean different things.",
    v => !!v.help && !/\b(?:call|phone|visit|email|write|ask|contact|desk|website|online)\b|@|\d{3}|https?:/i.test(v.help)
      && "Give the reader a practical way to reach help.",
    jargon, longSentence,
  ]),

  reminders: draft("Reminder options for a decision", [
    field("change", "Proposed change", "What would change for people?",
      "Compare how reminders reach people now with the proposed approach.",
      "Replace mailed appointment reminders with text messages to reduce delays."),
    field("barrier", "Who could miss a reminder", "Who might lose access or privacy?",
      "Consider shared devices, changed numbers, language and mail access.",
      "A shared phone may display a private message. A mailed reminder may miss someone who moved."),
    field("choice", "Alternative to compare", "What other option should the team consider?",
      "Identify how people could choose a channel and change it later.",
      "Offer text by choice, keep mail available and let people change their preference by phone."),
    field("input", "Input before a decision", "What would you ask people who use the service?",
      "Find a way to reach people who may miss the proposed reminders.",
      "Ask by phone and in person which reminder is easiest to use and what backup would work."),
    field("evidence", "Evidence to compare", "What would show that reminders work?",
      "Look beyond delivery counts. Compare outcomes and ask about unintended effects.",
      "Compare missed appointment rates by reminder choice before and after the change. Ask about privacy concerns."),
  ], [
    v => !!v.choice && !/\b(?:mail|letter|phone|call|voice|paper|post|in person|email)\b/i.test(v.choice)
      && "What option would reach someone without a working mobile number?",
    v => /\b(?:sent|delivered|delivery)\b/i.test(v.evidence) && !/attend|miss|appoint|reschedul|underst|reach/i.test(v.evidence)
      && "Delivery alone cannot show whether someone could attend. Include attendance or the ability to reschedule.",
    v => !!v.barrier && !/privacy|private|shared|confidential/i.test(terms(v))
      && "Could a message reveal something personal to someone else who uses the phone?",
  ]),

  meeting: draft("Community participation plan", [
    field("decision", "Decision open to input", "What can participants still influence?",
      "Name an actual choice and any limits on it.",
      "Decide when to offer the last appointment of the day."),
    field("people", "People to invite", "Whose perspective might be missing?",
      "Include a way to reach people who did not attend earlier meetings.",
      "Reach out to people who use late appointments and could not attend the weekday call."),
    field("access", "Ways to participate", "What arrangements will you confirm?",
      "Include access and language needs and a way to contribute outside the meeting.",
      "Confirm an accessible venue and interpreters. Offer a phone option and accept written comments."),
    field("question", "Opening question", "What will you ask?",
      "Invite people to describe what works for them without assuming a shared experience.",
      "What would an earlier closing time mean for you? What alternatives could work?"),
    field("return", "Report back", "How will participants hear what changed?",
      "Explain how you will share the decision, the reasons and any unresolved concerns.",
      "Send a plain-language summary in requested formats and invite corrections before announcing the schedule."),
  ], [
    v => /\b(?:finalized|already decided|no changes?|already approved)\b/i.test(v.decision)
      && "If the decision is settled, explain that limit. What part of implementation can people still shape?",
    v => !!v.access && !/phone|call|writ|mail|online|comment|record|survey|after|before|outside/i.test(v.access)
      && "Add a way for people to contribute if they cannot attend at the scheduled time.",
    v => /^(?:do|does|are|is|would|will|can)\b/i.test(v.question)
      && "Try an open question beginning with “What” or “How” to hear options you may have missed.",
  ]),

  opportunity: draft("Plan for an open assignment", [
    field("work", "Assignment and authority", "What opportunity is available?",
      "Describe the visible work, the decisions involved and the time commitment.",
      "Lead the project briefing in three weeks. Set the agenda and present recommendations to partners."),
    field("criteria", "Relevant criteria", "What does the work actually require?",
      "Separate essential skills from skills that someone could learn with support.",
      "The lead needs to explain a recommendation and invite questions. A coach can help with the presentation."),
    field("invitation", "Invitation to participate", "How will others hear about it?",
      "Offer a route for people outside the usual group to express interest.",
      "Share the scope and criteria with the full team in writing. Invite interest privately or in a check-in."),
    field("support", "Time and support", "What would make the assignment manageable?",
      "Name a workload adjustment and a way to get feedback.",
      "Shift one routine report to a backup. Schedule a rehearsal with a colleague."),
    field("review", "Selection review", "How will you check the choice?",
      "Consider who has had similar opportunities. Leave out personnel details.",
      "Compare the proposed selection with the criteria and the pattern of assignments over the past year."),
  ], [
    v => /\b(?:trusted|reliable|go-to|senior|natural leader|good fit|proven)\b/i.test(v.criteria)
      && "Translate judgments about familiarity or trust into an observable skill someone could demonstrate.",
    v => /\b(?:usual|same two|handpick|invite only)\b/i.test(v.invitation)
      && "How could someone outside the usual group learn about the assignment and express interest?",
    v => !!v.support && !/time|hour|workload|shift|cover|reassign|pause|defer|drop|reduce|backfill|schedule/i.test(v.support)
      && "Make room for the work. What can be reassigned, reduced or delayed?",
  ]),

  hiring: draft("Structured interview guide", [
    field("skill", "Skill needed on the job", "Which job responsibility will this question address?",
      "Name one relevant task and what success looks like.",
      "Explain a complicated service change so a reader can identify their next step."),
    field("question", "Question for every candidate", "What question will the panel ask?",
      "Use a shared, realistic situation that allows people to draw on different experiences.",
      "How would you explain a new application step to someone who cannot use the online form?"),
    field("evidence", "Evidence to listen for", "What would demonstrate the skill?",
      "Describe observable actions rather than personality or style.",
      "The response explains the step, checks which option works and confirms an accessible alternative."),
    field("access", "Interview arrangements", "How will people get the materials and request access?",
      "Use the appropriate recruitment contact for arrangements. Omit personal details.",
      "Provide the exercise in an accessible format and include the recruitment contact for accommodation requests."),
    field("panel", "Panel discussion", "How will the panel compare evidence?",
      "Describe what panelists will record before discussing their impressions.",
      "Record examples independently, then compare evidence against the same criteria and discuss differences."),
  ], [
    v => /\b(?:fit|polish|charisma|confidence|eye contact|accent|vibe|likeable|likable)\b/i.test(v.skill + " " + v.evidence)
      && "Check for style preferences. What observable work would demonstrate the skill directly?",
    v => !!v.question && !/\?|^(?:describe|explain|show|walk|tell|give)\b/i.test(v.question)
      && "Write the prompt as you would ask it so the panel can use the same wording.",
    v => !!v.panel && !/individual|independent|each|separate|before|first/i.test(v.panel)
      && "Consider having each panelist note evidence before the group hears the first opinion.",
  ]),

  procurement: draft("Solicitation review note", [
    field("condition", "Condition to review", "What does the draft ask suppliers to do?",
      "Describe one specific requirement or submission step.",
      "Bidders must show three previous contracts with state agencies."),
    field("impact", "Possible effect on access", "Who could be excluded, and how?",
      "Separate a suspected barrier from something suppliers have reported.",
      "A provider with comparable work for local organizations could be excluded before its work is considered."),
    field("purpose", "Business need", "What must the purchasing team be able to verify?",
      "Describe the outcome the condition is meant to protect.",
      "Verify that the provider can coordinate interpreters, accessible venues and transportation for community events."),
    field("alternative", "Option for procurement review", "What alternative would meet that need?",
      "Propose an equally usable way to demonstrate experience or submit a response.",
      "Ask procurement to consider equivalent projects with comparable scope and document the same criteria for all bidders."),
    field("access", "Access check before release", "How will the team test the process?",
      "Include documents, submission steps and the shared route for questions.",
      "Test forms by keyboard, confirm accessible instructions and publish answers through the designated question process."),
  ], [
    v => !!v.alternative && v.alternative.toLowerCase() === v.condition.toLowerCase()
      && "Try a different way to meet the business need and explain how bidders could demonstrate it.",
    v => /\b(?:waive|remove|delete|drop)\b/i.test(v.alternative) && !/review|procurement|confirm|check/i.test(v.alternative)
      && "Ask the procurement lead to verify which terms can change and what evidence would protect the business need.",
    v => !!v.access && !/keyboard|screen reader|accessib|format|test|assistive|language/i.test(v.access)
      && "Add a concrete test of the documents or submission process, such as completing it with a keyboard.",
  ]),

  disparities: draft("Outcome gap brief", [
    field("measure", "Outcome and comparison", "What did the data show?",
      "Use nonidentifying group totals, a time period and the number eligible in each group.",
      "Last quarter, 60 of 100 people requesting language assistance renewed on time, compared with 180 of 225 who did not request it."),
    field("limits", "Limits of the data", "Who or what might be missing?",
      "Check whether the groups, time periods and definitions are comparable.",
      "We do not know when language assistance became available or who needed help but never requested it."),
    field("hypothesis", "Possible explanation", "What barrier could help explain the gap?",
      "Treat the explanation as something to test. Consider an alternative cause.",
      "Waiting for language assistance could shorten the response window. Different follow-up practices could also contribute."),
    field("verify", "Evidence to seek", "What would help test the explanation?",
      "Pair a process check with an invitation to people affected.",
      "Compare time to assistance with renewal deadlines. Ask people where they had to wait."),
    field("response", "Change to consider", "What could the team change if the evidence supports it?",
      "Describe a reversible change and how you would compare the results.",
      "If waits matter, offer assistance earlier and compare on-time renewal rates after any approved change."),
  ], [
    v => !!v.measure && !/\b(?:of|out of|among|eligible|base|denominator|total|per)\b|\d\s*\/\s*\d/i.test(v.measure)
      && "Include the group totals behind the rates. A percentage on its own can hide a very small group.",
    v => /\b(?:proves?|caused by|definitely|always|never|must be)\b/i.test(v.hypothesis)
      && "State this as a possible explanation. What evidence would point to another cause?",
    v => !!v.verify && !/listen|ask|interview|feedback|hear|talk|conversation|discuss|survey|invite/i.test(v.verify)
      && "Include a way for people affected to describe what happened in their own words.",
  ]),

  resistance: draft("Response to a stalled decision", [
    field("fact", "What I observed", "What has happened so far?",
      "Describe an event or pattern without assigning motives.",
      "We have postponed testing the form with screen reader users twice."),
    field("effect", "Why this matters", "Who could be affected?",
      "Explain the practical consequence of waiting.",
      "If we release it without testing, someone may be unable to complete the form independently."),
    field("question", "Question for the team", "What might be getting in the way?",
      "Invite the team to name constraints such as timing, authority or resources.",
      "What could we move or resource differently to test the form while we can still change it?"),
    field("request", "Decision requested", "What can someone authorize now?",
      "Ask the responsible role for a specific action.",
      "Can the release lead reserve testing time today and confirm who can address any barriers found?"),
    field("fallback", "If the barrier remains", "Where will the unresolved issue go?",
      "Identify the decision maker who can address the tradeoff.",
      "Bring the access risk and timing options to the program owner before the release decision."),
  ], [
    v => /\b(?:they don['’]t care|lazy|obviously|always|never|sabotaging|unwilling)\b/i.test(v.fact)
      && "Describe the specific decision or delay that others can verify. Leave room to ask why it happened.",
    v => /\b(?:later|someday|soon|when we have time)\b/i.test(v.request)
      && "Suggest a concrete decision point so the issue does not slip to the next meeting again.",
    v => !!v.request && !/\b(?:lead|manager|supervisor|director|owner|team|coordinator|sponsor|chair)\b/i.test(v.request)
      && "Clarify which role has the authority to act on this request.",
  ]),

  training: draft("15-minute team practice agenda", [
    field("focus", "2 minutes · Introduce the decision", "What will the team practice?",
      "Choose one observable skill from everyday work.",
      "Close a service call so the person knows who will contact them next."),
    field("practice", "5 minutes · Try it in pairs", "What fictional situation will people try?",
      "Give each person a role. Offer a written way to participate.",
      "One person explains a handoff to another team. The listener describes what they expect next. Speak or write the exchange."),
    field("feedback", "3 minutes · Compare interpretations", "What will the listener check?",
      "Use a question that invites specific feedback.",
      "Who do you expect to hear from? Which words gave you that impression?"),
    field("retry", "3 minutes · Revise and try again", "What can the pair change and try again?",
      "Make the second attempt different from the first.",
      "Revise the ending to name the next team and a backup contact. Switch roles and try again."),
    field("apply", "2 minutes · Take it back to work", "What should change in the next real task?",
      "Choose something the team can use or verify.",
      "Check which promises we can keep before using the new wording on the next call."),
  ], [
    v => !!v.practice && !/write|written|text|type|chat|note|draw/i.test(v.practice)
      && "Offer a written option so people can participate without speaking in front of the group.",
    v => !!v.feedback && !v.feedback.includes("?")
      && "Give the listener a question they can answer with a specific example.",
    v => !!v.retry && v.retry.toLowerCase() === v.practice.toLowerCase()
      && "Change one detail on the second try so the team can see what effect it had.",
  ]),

  conversation: draft("Conversation guide", [
    field("start", "Opening", "How will you open the conversation?",
      "Address the person directly. Ask how they prefer to participate.",
      "How would you like us to go through the choices today?"),
    field("access", "Time and communication", "How will you make room for a response?",
      "Offer time and options without assuming what works.",
      "Take the time you need to respond. We can pause or arrange more time together."),
    field("support", "Support by choice", "How will you ask about involving others?",
      "Let the person decide what support they want.",
      "Would you like your companion to help with any part of this conversation?"),
    field("check", "Check my understanding", "How will you check your interpretation?",
      "Summarize what you heard and invite corrections.",
      "I’ll summarize what I heard. What did I miss or misunderstand?"),
    field("close", "Close the conversation", "What will you agree on before finishing?",
      "Ask about the next step and how the person wants to hear back.",
      "What would you like to do next, and how should we follow up with you?"),
  ], [
    v => !!v.start && !v.start.includes("?")
      && "Consider asking how the person would like to take part before explaining the options.",
    v => /\b(?:speak for you|answer for you|tell us what you want)\b/i.test(v.support) && !v.support.includes("?")
      && "Ask whether and how the person wants someone else to contribute.",
    v => /\b(?:do you understand|is that clear|got it)\b/i.test(v.check)
      && "Put the responsibility on the speaker. Try “What did I miss?” after summarizing what you heard.",
    longSentence,
  ]),
};
