import Link from "next/link";
import { WorkThrough, type Guide } from "@/components/work-through";
import styles from "@/components/work-through.module.css";

type Example = "meeting" | "notice";
type Props = { searchParams: Promise<{ example?: string | string[] }> };

const guides: Record<Example, Guide> = {
  meeting: {
    title: "How can you help someone lead their planning meeting?",
    topic: "Planning meeting",
    goal: "Try a response that gives the person time to share what matters to them. Then adapt it for your next meeting.",
    example: "A change to the agenda",
    story: "Imagine you’re meeting with Jo to plan a ride to a new job. Jo invited an aunt to help. As the team opens its transportation checklist, Jo types a message.",
    quote: "I want to tell you what happened on the bus. It takes me a while to type.",
    question: "What would you say to Jo?",
    reminder: "Jo wants to describe a bus ride before the team plans transportation to work. Jo’s aunt is there to help.",
    hint: "What has Jo already asked for? How could you make room for that and let Jo decide when to bring in a supporter?",
    choices: [
      {
        words: "Let’s go through the checklist while you type. We’ll come back to the bus.",
        response: "Could the story change the plan?",
        feedback: "You’ve allowed time to type, but Jo may have to follow the conversation at the same time. The team could also rule out a good option too soon. Pause the checklist and wait for Jo’s message.",
      },
      {
        words: "Let’s pause here. Take the time you need. I’d like to hear what happened.",
        response: "Jo gets to set the pace",
        feedback: "The pause gives Jo room to finish a thought before the team suggests a ride. Wait for the message, then check what you heard. You might ask, “How would you like your aunt to be involved?”",
      },
      {
        words: "Would it help if your aunt told us about the ride first?",
        response: "Who gets to tell the story first?",
        feedback: "Jo chose to bring a supporter. Hearing someone else’s account first could shape what the team takes from Jo’s story. Give Jo time, then ask if there’s anything the aunt could add.",
      },
    ],
    application: "Words for your next planning meeting",
    setup: "Before you settle on an agenda, ask the person how they’d like to take part. Offer the questions in a format they can use.",
    starter: "What would you like us to talk about first? How would you like to share your ideas? Who would you like to have with you?",
    followUp: "Ask one question at a time and wait for a response. At the end, share what you heard and ask, “What should we change before we agree on the next step?”",
    packet: "meeting-access",
    packetLabel: "Plan an accessible meeting",
    practiceHref: "/practice/disability/person-centered",
    practiceLabel: "Try another planning conversation",
  },
  notice: {
    title: "How can you make a notice easier to act on?",
    topic: "Renewal notice",
    goal: "Try rewriting the first lines of a notice so the reader can tell what to send, how to send it and when it’s due.",
    example: "Does the whole form need to go back?",
    story: "Imagine a parent who mailed a renewal form last week. After work, they open a letter and read the first line.",
    quote: "Additional documentation is required for continued processing.",
    question: "How would you open the letter?",
    reminder: "The parent’s renewal form arrived. Only the signature on the last page is missing. In this example, the parent can mail back just that page in the enclosed envelope. The due date appears below the opening lines.",
    hint: "Imagine the parent has a minute to read this. Could they pick out the right page and know what to do with it?",
    choices: [
      {
        words: "Please send the missing information by the date below so we can finish reviewing your renewal.",
        response: "What would the parent put in the envelope?",
        feedback: "The reason and timing are clearer. The parent still has to guess what’s missing. Naming the signature and the page could save a phone call or a trip to make copies.",
      },
      {
        words: "Please send a signed copy of your renewal form in the enclosed envelope by the date below.",
        response: "Would the parent send more than you need?",
        feedback: "You’ve explained how to respond and pointed to the deadline. A signed copy sounds like the whole form. Acknowledge what arrived and specify which page to return.",
      },
      {
        words: "We received your form. Please sign and return just the last page in the enclosed envelope by the date below.",
        response: "The parent can act on the first two lines",
        feedback: "Confirming receipt answers one worry. Naming the page and the action helps the parent avoid repeating work. Check that the date is easy to find and the letter explains how to get help if mailing the page is difficult.",
      },
    ],
    application: "Words for your next notice",
    setup: "If you’re asking for something that’s missing, start with what arrived. Adapt these lines to the options the program actually offers.",
    starter: "We received [what arrived]. Please [specific action] by [date]. You can [how to respond]. For help or another format, [how to reach us].",
    followUp: "Ask a colleague to read a sample without personal details. What would they send, how and by when? Check the answer against the program’s instructions and keep all required wording, including appeal rights.",
    packet: "plain-language-notice",
    packetLabel: "Draft a notice",
    practiceHref: "/practice/plain-language",
    practiceLabel: "Try another rewrite",
  },
};

async function selectedExample({ searchParams }: Props): Promise<Example> {
  return (await searchParams).example === "notice" ? "notice" : "meeting";
}

export async function generateMetadata(props: Props) {
  const guide = guides[await selectedExample(props)];
  return { title: guide.title, description: guide.goal };
}

export default async function WorkThroughPage(props: Props) {
  const example = await selectedExample(props);
  const guide = guides[example];
  const other = example === "meeting" ? "notice" : "meeting";
  return (
    <div className={`shell ${styles.page}`}>
      <p className={`crumbs ${styles.switcher}`}>
        <Link href="/">Home</Link>
        <a href={`/work-through?example=${other}`}>
          {other === "notice" ? "Try the notice example" : "Try the planning meeting example"}
        </a>
      </p>
      <h1>{guide.title}</h1>
      <WorkThrough key={example} guide={guide} />
    </div>
  );
}
