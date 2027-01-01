import { notFound } from "next/navigation";
import books from "@/data/amplify/bookshelf.json";
import { BookCover, clubPath } from "@/components/book-cover";
import { ClubInvitation } from "@/components/club-invitation";
import { amplifyPath } from "@/lib/workplace/activities";
import "@/components/workplace-program.css";
import "@/components/bookshelf.css";

type Props = { params: Promise<{ book: string }> };

function findBook(slug: string) {
  const item = books.find(b => b.id === slug);
  if (!item) notFound();
  return item;
}

export async function generateMetadata({ params }: Props) {
  const book = findBook((await params).book);
  return { title: book.title + " | Amplify Equity book club", description: book.hook };
}

export default async function BookGuide({ params }: Props) {
  const b = findBook((await params).book);
  const companion = books.find(other => other.topic === b.topic && other.id !== b.id);
  const invitation = [
    "Join us for a 30-minute conversation about " + b.title + " on [date and time] at [room or link].",
    b.invitation,
    "Our question is “" + b.hook + "”",
    "You’re welcome to speak, write or listen. You can join us even if you haven’t read the book. We’ll have a short example to discuss together.",
    "Reading or audio link [add here]. For a different format or help joining, contact [host].",
  ].join("\n\n");
  return <article className="shell colleague-page shelf-guide">
    <nav aria-label="Breadcrumb"><a href={amplifyPath}>Amplify Equity</a><span aria-hidden="true">›</span>
      <a href={clubPath + "#bookshelf"}>Book club bookshelf</a></nav>
    <header className="shelf-mast">
      <div aria-hidden="true" className="shelf-art"><BookCover book={b}/></div>
      <div>
        <p className="colleague-kicker">{b.topic}</p>
        <h1>{b.title}</h1>
        <p className="shelf-author">{b.by}</p>
        <p>{b.why}</p>
        <a className="colleague-action" href={"/amplify-books/" + b.id + ".docx"} download>Download facilitator guide (Word)</a>
        <p className="shelf-file">Two pages with a host plan and a discussion sheet to share.</p>
      </div>
    </header>
    <div className="shelf-session">
      <div>
        <section>
          <h2>Before you meet</h2>
          <p>{b.read}</p>
          <p>Ask which formats work for the group. If the book is hard to find, you can use the situation below on its own.</p>
          <div className="shelf-related">
            <a href={"/r/" + b.slug}>Read the One DSD Library notes</a>
            <a href={b.source}>Book details from the publisher</a>
          </div>
        </section>
        <section className="shelf-agenda">
          <h2>A half hour together</h2>
          <h3><span>5 min</span> Welcome everyone</h3>
          <p>“{b.hook}”</p>
          <p>Give everyone a moment to think. People can speak, type, listen or pass. Leave names and private details out of examples.</p>
          <h3><span>7 min</span> Read or listen</h3>
          <p>Use your chosen passage or read this fictional situation together.</p>
          <blockquote>{b.scene}</blockquote>
          <h3><span>10 min</span> Choose a question</h3>
          <ol>{b.questions.map(q => <li key={q}>{q}</li>)}</ol>
          <div className="colleague-example"><h4>For the host</h4><p>{b.tip}</p></div>
          <h3><span>5 min</span> Try it together</h3>
          <p>{b.tryIt}</p>
          <p><strong>What to look for</strong></p><p>{b.check}</p>
          <h3><span>3 min</span> Close the conversation</h3>
          <p>Thank everyone. Ask what they’d like to remember or revisit. If an idea should go further, agree on the wording, who can hear it and how to bring an answer back. It’s also fine to finish here.</p>
        </section>
      </div>
      <div>
        <ClubInvitation text={invitation}/>
        {companion && <section className="shelf-pair">
          <h2>For another conversation</h2>
          <a href={clubPath + "/" + companion.id}>{companion.title}</a>
          <p>{companion.hook}</p>
        </section>}
      </div>
    </div>
    <nav aria-label="Book club resources" className="shelf-bottom">
      <a href={clubPath + "#bookshelf"}>Back to the bookshelf</a>
      <a href={amplifyPath + "/co-leads"}>Tips for co-hosts</a>
      <a href={clubPath + "#your-book"}>Use your own book</a>
    </nav>
  </article>;
}
