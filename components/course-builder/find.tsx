"use client";

import { useId, useMemo, useState } from "react";
import { findMatches, replaceMatches, type Match } from "@/lib/courses/builder/find";
import type { Draft } from "@/lib/courses/builder/draft";
import { kindEntry } from "@/lib/courses/builder/kinds";
import { focusSoon, useBuilder } from "./context";

const count = (n: number, one: string, many = `${one}es`) => `${n} ${n === 1 ? one : many}`;

/** The heading of a group of matches: the course details, the sections, or a lesson and its block. */
function groupName(draft: Draft, match: Match): { key: string; lesson: string; block?: string } {
  if (!match.lesson) return { key: match.section !== undefined ? "sections" : "course", lesson: match.section !== undefined ? "Sections" : "Course details" };
  const at = draft.course.lessons.findIndex(lesson => lesson.id === match.lesson);
  const lesson = `Lesson ${at + 1}: ${draft.course.lessons[at]?.title ?? ""}`;
  if (!match.block) return { key: match.lesson, lesson, block: "The lesson’s title and recordings" };
  const blocks = draft.course.lessons[at].blocks;
  const b = blocks.findIndex(entry => entry.key === match.block);
  return { key: `${match.lesson}/${match.block}`, lesson, block: `Block ${b + 1}, ${kindEntry(blocks[b].block.kind).name}` };
}

/**
 * Find and replace across the whole course. Matches are listed by lesson and block with the words around them. Replace
 * all is one change: Undo puts every match back.
 */
export function FindView({ onGo }: { onGo: (match: Match) => void }) {
  const { draft, edit } = useBuilder();
  const id = useId();
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWords, setWholeWords] = useState(false);
  const [done, setDone] = useState("");
  const matches = useMemo(() => findMatches(draft, query, { matchCase, wholeWords }), [draft, query, matchCase, wholeWords]);
  const groups = useMemo(() => {
    const list: { key: string; lesson: string; block?: string; matches: { match: Match; number: number }[] }[] = [];
    matches.forEach((match, i) => {
      const name = groupName(draft, match);
      const last = list.at(-1);
      if (last?.key === name.key) last.matches.push({ match, number: i + 1 });
      else list.push({ ...name, matches: [{ match, number: i + 1 }] });
    });
    return list;
  }, [draft, matches]);
  const places = new Set(matches.map(match => `${match.lesson}/${match.block}/${match.section}`)).size;
  const found = query ? matches.length ? `${count(matches.length, "match")} in ${places} ${places === 1 ? "place" : "places"}.` : "No matches." : "";

  /**
   * Replacing takes away the match, and the button pressed with it. Focus moves to the match that now has its number,
   * or to the one before it, or, once there are none, to the Find field; the status line says what was replaced.
   */
  function replace(chosen: Match[], all: boolean, number = 0) {
    const name = all ? `${count(chosen.length, "match")} of “${query}” replaced with “${replacement}”` : `“${query}” replaced with “${replacement}” in ${chosen[0].part.toLowerCase()}`;
    const action = replaceMatches(draft, chosen, replacement, name);
    if (!action) return;
    const result = edit(action);
    const words = result.ok ? `${all ? `Replaced ${count(chosen.length, "match")}` : "Replaced 1 match"}. Undo puts ${all && chosen.length > 1 ? "them" : "it"} back.` : result.message;
    // Said once, in this view's own status line.
    setDone(words);
    focusSoon(...(all ? [] : [`[data-replace="${number}"]`, `[data-replace="${number - 1}"]`]), `[id="${id}-find"]`);
  }

  let lessonShown = "";
  return <section className="cb-find" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Find and replace</h2>
    <p className="cb-help">Searches the course details, section names, lesson titles, every block’s words, transcripts and photograph descriptions. Addresses of files and links are left as they are.</p>
    <form className="cb-find-form" role="search" aria-label="Find in the course" onSubmit={event => event.preventDefault()}>
      <div className="cb-field"><label htmlFor={`${id}-find`}>Find</label>
        <input id={`${id}-find`} type="search" className="cb-words" value={query} onChange={event => { setQuery(event.target.value); setDone(""); }} /></div>
      <div className="cb-field"><label htmlFor={`${id}-replace`}>Replace with</label>
        <input id={`${id}-replace`} type="text" className="cb-words" value={replacement} onChange={event => setReplacement(event.target.value)} /></div>
      <div className="cb-row">
        <label className="cb-mark"><input type="checkbox" checked={matchCase} onChange={event => setMatchCase(event.target.checked)} /><span>Match case</span></label>
        <label className="cb-mark"><input type="checkbox" checked={wholeWords} onChange={event => setWholeWords(event.target.checked)} /><span>Whole words</span></label>
      </div>
    </form>
    <p className="cb-status" role="status" aria-live="polite">{done || found}</p>
    {matches.length ? <p><button type="button" className="cb-small cb-strong" data-tool="replace-all" onClick={() => replace(matches, true)}>Replace all {count(matches.length, "match")}</button></p> : null}
    {groups.map(group => {
      const newLesson = group.lesson !== lessonShown;
      lessonShown = group.lesson;
      return <section key={group.key} className="cb-find-group" aria-label={group.block ? `${group.lesson}, ${group.block}` : group.lesson}>
        {newLesson ? <h3>{group.lesson}</h3> : null}
        {group.block ? <h4>{group.block}</h4> : null}
        <ol className="cb-find-list">
          {group.matches.map(({ match, number }) => <li key={number}>
            <p><span className="cb-find-part">{match.part}:</span> {match.before}<mark>{match.found}</mark>{match.after}</p>
            <div className="cb-row">
              <button type="button" className="cb-small" aria-label={`Go to match ${number}: ${match.part}, ${group.block ?? group.lesson}`} onClick={() => onGo(match)}>Go to</button>
              <button type="button" className="cb-small" data-replace={number} aria-label={`Replace match ${number}: ${match.part}, ${group.block ?? group.lesson}`} onClick={() => replace([match], false, number)}>Replace</button>
            </div>
          </li>)}
        </ol>
      </section>;
    })}
  </section>;
}
