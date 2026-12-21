/** The person asked for current or outside information in so many words, so the web search gets its full time. */
export function asksForCurrentOrOutside(question: string): boolean {
 return /\b(latest|current|today|recent|verify|look up|search|external|outside|law|legal|eligib\w*|deadline|regulat\w*|statute|benefit amount|funding)\b/i.test(question) || /compar\w*.*(?:studies|research|evidence)/i.test(question);
}

/** Search externally when facts may change or the person asks for outside evidence. */
export function shouldSearchWeb(question: string, options: { attachment?: boolean; pagePath?: string } = {}): boolean {
 if (options.attachment) return false;
 if (asksForCurrentOrOutside(question)) return true;
 if (options.pagePath?.split("?")[0] === "/culture-navigator") return false;
 if (/\b(fictional|hypothetical)\b/i.test(question) && !/\b(current|latest|verify|external|search|look up)\b/i.test(question)) return false;
 if (/racioethnic|management ethnic representativeness|what opportunity looks like at work|garcia.{0,40}2026/i.test(question)) return false;
 if (options.pagePath && /\b(this (?:page|lesson|course|example|section)|summarize|rephrase|explain this|help me reflect|practice this)\b/i.test(question)) return false;
 return true;
}

const ASKS_TO_VERIFY = /\b(?:verif(?:y|ied|ication)|confirm(?:ed)? (?:with|from|against)|double[- ]check|fact[- ]check|look(?:ing)? (?:it |this |that )?up|search (?:the )?(?:web|internet|online)|up[- ]to[- ]date|(?:official|outside|external|primary|current|reliable) sources?|cite (?:a |an |the |your )?sources?)\b/i;
const ASKS_FOR_CURRENT = /\b(?:latest|current(?:ly)?|most recent|as of (?:today|now|this year)|this year|right now|today)\b/i;
/** A law, court decision or program named by its title, or a figure an agency sets each year. */
const NAMED_LAW_OR_PROGRAM = /\b(?:[A-Z][\w'’.-]*(?: (?:of|for|and|the|with|in|on|[A-Z][\w'’.-]*))* (?:Act|Amendments?|Plan|Program|Rule|Decision|Waiver|Order|Statutes?|Code|Guidelines?|Standards?)|Olmstead|Title [IVX]+|Section \d+|\d+ (?:U\.?S\.?C\.?|C\.?F\.?R\.?)|Minn(?:esota|\.) (?:Stat(?:utes?|\.)|Rules?))\b/;
const NAMED_FIGURE = /\b(?:poverty (?:guidelines?|level|line)|minimum wage|mileage rate|income (?:limits?|guidelines?|standards?)|asset limits?|benefit amounts?|cost[- ]of[- ]living adjustment|payment (?:rates?|standards?)|reimbursement rates?|FPL|FPG|COLA)\b/i;

/** The person asked, in so many words, for the answer to be checked against an outside source. */
export function asksToVerify(question: string): boolean {
 return ASKS_TO_VERIFY.test(question);
}

/**
 * The question depends on an outside fact: the person asked for it to be verified or looked up, asked for what is
 * current or latest, or named a law, a program or a figure that only its publisher can state. When the first web
 * search finds nothing for such a question it is tried once more, in different words.
 */
export function asksForOutsideCheck(question: string): boolean {
 return ASKS_TO_VERIFY.test(question) || ASKS_FOR_CURRENT.test(question) || NAMED_LAW_OR_PROGRAM.test(question) || NAMED_FIGURE.test(question);
}

/**
 * The same question put to the web search a second time, in different words: the request to verify is taken out
 * (the search treats it as an instruction to itself), and the search is pointed at whoever sets or publishes the fact.
 * Nothing is added that the person did not write.
 */
export function reformulatedWebQuestion(question: string): string {
 const [asked, ...notes] = question.split(/\n\n(?=\(The person is reading a page titled )/);
 const core = asked
  .replace(/\b(?:please |can you |could you |kindly )?(?:verify|confirm|double[- ]check|fact[- ]check)(?: (?:this|that|it))?(?: (?:with|from|against|using) (?:a |an |the )?(?:current |official |outside |external |primary |reliable )*sources?)?[.!?]?/gi, " ")
  .replace(/\b(?:please |can you |could you )?(?:look (?:it|this|that) up|search (?:the )?(?:web|internet|online)(?: for (?:it|this|that))?)[.!?]?/gi, " ")
  .replace(/\s+([.,;:!?])/g, "$1").replace(/\s+/g, " ").trim() || asked.trim();
 return `${core}\n\nSearch again with different words. Find the page of the agency, court, legislature or organization that sets or publishes this, and report exactly what that page states, with the year or effective date it gives.${notes.length ? `\n\n${notes.join("\n\n")}` : ""}`;
}

/**
 * Published research (OpenAlex) is searched only when the person is asking what studies show.
 * EXPLICIT wording names research itself. IMPLIED wording asks about evidence or whether a practice works,
 * which a policy or procedure question can also use ("what evidence do I need to submit"), so it does not count there.
 */
const EXPLICIT_RESEARCH = new RegExp("\\b(?:" + [
 "peer[- ]reviewed", "meta[- ]?analys[ei]s", "systematic reviews?", "literature review",
 "(?:research|academic|scientific|scholarly) (?:literature|evidence|findings?|studies|papers?|articles?)",
 "scholarly", "empirical(?:ly)?", "(?:evidence|research)[- ](?:based|backed|informed|supported)", "randomi[sz]ed",
 "(?:published|recent|current|existing|any|cite|citing|find|show me|is there|are there|what|which)\\s+(?:\\w+\\s+){0,2}?(?:research|studies)",
 "(?:does|do|did|has|have) (?:the |any )?(?:research|studies|science)",
 "research (?:says?|shows?|suggests?|finds?|found|indicates?|supports?|tells?|on|about|into|behind|for)",
 "stud(?:y|ies) (?:says?|shows?|suggests?|finds?|found|indicates?|supports?|on|about|of)",
 "(?:backed|supported|informed) by (?:research|studies|science)",
 // Natural phrasings added 2026-12-20: "according to research", "researchers have found", "what does the literature say", "has this been studied".
 "according to (?:the |recent |current |published |some |most )?(?:research|studies|science|literature|researchers)",
 "researchers (?:have |has )?(?:say|said|found|shown|show|suggest|suggested|learned|concluded|conclude)",
 "(?:the )?(?:science|literature) (?:says?|shows?|suggests?|finds?|found|indicates?|supports?|behind)",
 "(?:been|being) (?:studied|researched)",
 "known from (?:the )?(?:research|studies|literature)",
].join("|") + ")\\b", "i");
const IMPLIED_RESEARCH = /\b(?:evidence (?:base|for|that|on|behind|about|supports?|suggests?|shows?|says?)|(?:is there|any|scientific|strong(?:er)?|good|best|what) evidence|how effective|effectiveness|efficacy|what works|proven to|(?:does|do|is|are) (?:\w+\s+){1,6}?(?:work|help|improve|reduce|increase|effective))\b/i;
const POLICY_OR_PROCEDURE = /\b(?:polic(?:y|ies)|procedures?|require[sd]?|requirements?|eligib\w*|deadlines?|statutes?|rules?|laws?|legal\w*|regulat\w*|bulletins?|forms?|approv\w*|appeals?|benefits?|waivers?|licens\w*|contracts?|submit|apply|allowed|effective (?:date|on|in|from|as of|january|february|march|april|may|june|july|august|september|october|november|december))\b/i;

/** The person asked for research or studies in so many words, rather than asking whether something works. */
export function asksForResearch(question: string): boolean {
 return EXPLICIT_RESEARCH.test(question);
}

export function shouldSearchResearch(question: string, options: { attachment?: boolean; pagePath?: string } = {}): boolean {
 if (options.attachment) return false;
 if (EXPLICIT_RESEARCH.test(question)) return true;
 if (options.pagePath?.split("?")[0] === "/culture-navigator") return false;
 if (/\b(fictional|hypothetical)\b/i.test(question)) return false;
 if (options.pagePath && /\b(this (?:page|lesson|course|example|section)|summarize|rephrase|explain this|help me reflect|practice this)\b/i.test(question)) return false;
 return IMPLIED_RESEARCH.test(question) && !POLICY_OR_PROCEDURE.test(question);
}

const RESEARCH_STOPWORDS = new Set("a about above after again against all also am an and any are aren as at be because been before being below between both but by can could did do does doing don down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your yours tell give please know want need like think thing things lot really actually maybe much many get got make made use used using works working help helps improve improves reduce reduces increase increases improving reducing increasing helping among effective effectiveness efficacy proven research researchers study studies evidence literature reviewed scholarly academic scientific empirical published recent current latest existing cite citing find show shows showed say says said suggest suggests found findings finding indicate indicates supports supported backed informed based paper papers article articles journal journals mr mrs ms dr named called".split(" "));
/** Organizations and places that say where the person works, not what the research is about. */
const NOT_A_TOPIC = new Set(["dhs", "dsd", "mn", "usa", "ok", "faq", "pdf", "hr"]);
const PERSON_VERB = /^(?:is|was|has|had|keeps|kept|said|says|told|asked|wants|wanted|refuses|refused|complained|reported|who|and|feels|felt|thinks|needs|needed)$/i;
const MAX_RESEARCH_TERMS = 8;

/** Only plain lowercase words: no digits, addresses or punctuation that could carry an identifier. */
export function isSafeResearchQuery(query: string): boolean {
 return query.length <= 120 && /^[a-z]+(?:-[a-z]+)*(?: [a-z]+(?:-[a-z]+)*){1,7}$/.test(query);
}

function researchTerms(text: string): string[] {
 const cleaned = text.replace(/https?:\/\/\S+|www\.\S+/gi, " ").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ").replace(/["“][^"“”]{0,200}["”]/g, " ").replace(/\S*\d\S*/g, " ").replace(/\bpeer[- ]reviewed\b|\b(?:systematic|literature) reviews?\b|\bmeta[- ]?analys[ei]s\b/gi, " ");
 const terms: string[] = [];
 for (const sentence of cleaned.split(/(?<=[.!?;:])\s+|\n+/)) {
  const words = sentence.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
  words.forEach((raw, i) => {
   const possessive = /['’]s$/i.test(raw);
   const word = raw.replace(/['’]s$/i, "").replace(/['’]/g, "").replace(/^-+|-+$/g, "");
   const capital = /^[A-Z]/.test(word), acronym = /^[A-Z]{3,6}$/.test(word);
   // A capitalized word inside a sentence is treated as a name (person, place, office) and left out. An acronym such as PTSD can stay.
   if (capital && !acronym && i > 0) return;
   // The first word of a sentence stays unless it reads as a name: possessive, followed by another name or by what a person does.
   if (capital && !acronym && i === 0 && (possessive || (words[1] && (/^[A-Z][a-z]/.test(words[1]) || PERSON_VERB.test(words[1]))))) return;
   const lower = word.toLowerCase();
   if (lower.length < 3 || lower.length > 30 || RESEARCH_STOPWORDS.has(lower) || NOT_A_TOPIC.has(lower) || terms.includes(lower)) return;
   terms.push(lower);
  });
 }
 return terms;
}

/**
 * The few topic words sent to the research index. Built from the person's question only (never an attachment or the
 * page they are reading), with names, numbers, addresses and quoted wording left out. Null when no safe topic remains.
 */
export function researchQuery(question: string, previousQuestion?: string): string | null {
 const asking = question.split(/(?<=[.!?])\s+|\n+/).filter(sentence => EXPLICIT_RESEARCH.test(sentence) || IMPLIED_RESEARCH.test(sentence)).join(" ");
 let terms = researchTerms(asking);
 if (terms.length < 2) terms = researchTerms(question);
 if (terms.length < 2 && previousQuestion) terms = [...new Set([...researchTerms(previousQuestion), ...terms])];
 const query = terms.slice(0, MAX_RESEARCH_TERMS).join(" ");
 return isSafeResearchQuery(query) ? query : null;
}
