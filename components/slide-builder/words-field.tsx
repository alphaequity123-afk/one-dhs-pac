"use client";

/**
 * The Words box of a text or a coloured block, with Bold, Italic and Link beside its label for the words selected in it,
 * and the keys people know for them (Ctrl or Command with B, I and K). The marks are written for the author
 * (lib/slides/restyle.ts), and each press is one step of Undo.
 */
import { useContext, useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type KeyboardEvent } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { asLink } from "@/lib/slides/inline";
import { dressWords, selectedWords, type Dress, type Selected, type ValueNames } from "@/lib/slides/restyle";
import { AnnounceContext, Dialog, TextField } from "./fields";

const W = WORDS.wordTools;
type Asked = Selected & { text: string; words: string; link?: string };

/**
 * Puts other words in a box the way typing does, so that the browser's own Undo (Ctrl+Z in the box) takes them back
 * too, and selects some of them. Only the part that differs is typed.
 */
function typeInto(box: HTMLTextAreaElement, { text, start, end }: Selected & { text: string }) {
  const old = box.value, most = Math.min(old.length, text.length);
  let from = 0, back = 0;
  while (from < most && old[from] === text[from]) from++;
  while (back < most - from && old[old.length - 1 - back] === text[text.length - 1 - back]) back++;
  box.focus();
  if (old !== text) {
    const words = text.slice(from, text.length - back);
    box.setSelectionRange(from, old.length - back);
    document.execCommand(words ? "insertText" : "delete", false, words);
  }
  box.setSelectionRange(start, end);
}

export function WordsField({ names, ...field }: Omit<ComponentProps<typeof TextField>, "multiline" | "area" | "tools" | "onKeyDown"> & { names: ValueNames }) {
  const announce = useContext(AnnounceContext), area = useRef<HTMLTextAreaElement>(null), id = useId();
  const [asked, setAsked] = useState<Asked | null>(null), [problem, setProblem] = useState<string | null>(null);
  // What the dialog was told is done once it has closed and the page is drawn: typing while React draws would lose what is selected.
  const next = useRef<(() => void) | null>(null);
  useEffect(() => {
    const act = next.current;
    next.current = null;
    if (!asked && act) window.setTimeout(act, 0);
  }, [asked]);

  const now = () => { const box = area.current!; return { text: box.value, start: box.selectionStart, end: box.selectionEnd }; };
  const dress = (how: Dress, from = now()) => {
    const box = area.current, dressed = dressWords(from.text, from, how, names);
    if (!dressed) announce(W.none);
    if (!dressed || !box) return;
    // A step of its own in Undo, apart from the typing before it and after it.
    field.onDone();
    typeInto(box, dressed);
    field.onDone();
    announce(W.done(typeof how === "object" ? "link" : how, dressed.on));
  };
  const askLink = () => {
    const from = now(), found = selectedWords(from.text, from, names);
    if (!found) { announce(W.none); return; }
    setProblem(null);
    setAsked({ ...from, ...found });
  };
  const close = (then?: () => void) => { next.current = then ?? null; setAsked(null); };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const link = asLink(String(new FormData(event.currentTarget).get("address") ?? ""));
    if (!link) setProblem(W.badAddress);
    else if (asked) close(() => dress({ link }, asked));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const act = { b: () => dress("bold"), i: () => dress("italic"), k: askLink }[event.key.toLowerCase()];
    if (!act) return;
    event.preventDefault();
    act();
  };

  // A press with the mouse leaves the box as it is, with its words selected.
  const tools = <div className="sb-word-tools" role="group" aria-label={W.group} onMouseDown={event => { if (!asked) event.preventDefault(); }}>
    <button type="button" className="sb-button shows-bold" aria-keyshortcuts="Control+B" onClick={() => dress("bold")} data-dress="bold">{W.bold}</button>
    <button type="button" className="sb-button shows-italic" aria-keyshortcuts="Control+I" onClick={() => dress("italic")} data-dress="italic">{W.italic}</button>
    <button type="button" className="sb-button shows-address" aria-keyshortcuts="Control+K" onClick={askLink} data-dress="link">{W.link}</button>
    <Dialog open={asked !== null} title={W.linkTitle} onClose={() => close()}>
      {asked ? <form onSubmit={submit} noValidate>
        <p>{W.linkWords(asked.words)}</p>
        <div className="sb-field">
          <label htmlFor={id}>{W.address}</label>
          <input id={id} name="address" type="text" inputMode="url" autoComplete="off" spellCheck={false} defaultValue={asked.link ?? ""} autoFocus
            aria-invalid={problem ? true : undefined} aria-describedby={[problem ? `${id}-problem` : "", `${id}-help`].filter(Boolean).join(" ")} />
          <p className="sb-help" id={`${id}-help`}>{W.addressHelp}</p>
          {problem ? <p className="sb-problem" id={`${id}-problem`} role="alert">{problem}</p> : null}
        </div>
        <div className="sb-row">
          <button type="submit" className="sb-button is-primary">{asked.link ? W.changeLink : W.addLink}</button>
          {asked.link ? <button type="button" className="sb-button" onClick={() => close(() => dress({ link: null }, asked))}>{W.removeLink}</button> : null}
          <button type="button" className="sb-button" onClick={() => close()}>{WORDS.map.cancel}</button>
        </div>
      </form> : null}
    </Dialog>
  </div>;
  return <TextField {...field} multiline area={area} tools={tools} onKeyDown={onKeyDown} />;
}
