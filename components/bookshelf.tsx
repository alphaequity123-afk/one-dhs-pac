"use client";

import { useState } from "react";
import books from "@/data/amplify/bookshelf.json";
import { BookCover, clubPath } from "./book-cover";
import "./bookshelf.css";

const topics = ["All books", ...new Set(books.map(b => b.topic))];

export function Bookshelf() {
  const [topic, setTopic] = useState(topics[0]);
  const matches = topic === topics[0] ? books : books.filter(b => b.topic === topic);
  return <section aria-labelledby="bookshelf" className="reading-shelf">
    <div className="shelf-top">
      <h2 id="bookshelf" tabIndex={-1}>The Amplify bookshelf</h2>
      <a href="#your-book">Use your own book</a>
    </div>
    <p>Pick a question you’d like to explore. Each book comes with a short reading suggestion, a 30-minute guide and an example you can discuss without a copy of the book.</p>
    <div className="shelf-topics" role="group" aria-label="Choose a topic">
      {topics.map(name => <button key={name} type="button" aria-pressed={name === topic}
        onClick={() => setTopic(name)}>{name}</button>)}
    </div>
    <label className="shelf-mobile">Browse by topic
      <select value={topic} onChange={event=>setTopic(event.target.value)}>
        {topics.map(name=><option key={name}>{name}</option>)}
      </select>
    </label>
    <p role="status" className="shelf-status">{matches.length} books{topic === topics[0] ? "" : " for " + topic.toLowerCase()}</p>
    <ul className="shelf-books">
      {matches.map(b => <li key={b.id}>
        <a className="shelf-book" href={clubPath + "/" + b.id}>
          <BookCover book={b}/>
          <div className="shelf-caption">
            <span className="shelf-theme">{b.topic}</span>
            <span className="shelf-question">{b.hook}</span>
            <span className="shelf-open">Open guide<span aria-hidden="true"> →</span></span>
          </div>
        </a>
      </li>)}
    </ul>
    <div className="shelf-download">
      <div><h3>Hosting a group?</h3>
        <p>Each Word file includes a plan, an invitation you can adapt and a discussion sheet to share. You can also download one guide from its book page.</p>
      </div>
      <a className="colleague-action" download href="/amplify-books/amplify-book-club.zip">Download all eight guides (ZIP)</a>
    </div>
    <h2 id="your-book" tabIndex={-1}>Plan a gathering with your own book</h2>
    <p>Use the outline below with any reading your group chooses.</p>
  </section>;
}
