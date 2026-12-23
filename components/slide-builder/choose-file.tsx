"use client";

/**
 * Adding a file of the person's own, for the parts that do it: "Choose a picture", which puts a picture on the slide in
 * one step, wherever it is offered (on the slide where a design keeps a place for one, in a picture's own fields, in the
 * Objects tab); "Choose a document", which puts a button on the slide that hands it over; and the one way every part
 * hands a file to the host.
 */
import { useEffect, useId, useRef, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import type { MediaKind } from "@/lib/slides/file-types";
import type { Added, SlideMedia } from "@/lib/slides/host";
import type { EditorApi } from "./context";
import { Problem } from "./fields";

type Item = Extract<Added, { ok: true }>["item"];

/** Hands a file to the host, or lets the host ask for one in its own window (`file` null): what to add to the course, why there is nothing, or null when the person chose nothing. */
export async function addFile(media: SlideMedia, file: File | null, wanted?: readonly MediaKind[]): Promise<{ item: Item } | { problem: string } | null> {
  let result: Added;
  try { result = await media.add(file, wanted); } catch { return { problem: WORDS.uploads.failed }; }
  // Where one kind of file is asked for, the reason for refusing another names that kind alone.
  const other = (wanted?.length === 1 ? { picture: WORDS.uploads.notPicture, audio: WORDS.uploads.notRecording, captions: null, document: WORDS.uploads.notDocument }[wanted[0]] : null) ?? WORDS.uploads.refusedType;
  if (result.ok) return wanted && !wanted.some(kind => kind === result.item.kind) ? { problem: other } : { item: result.item };
  if (result.why === "canceled") return null;
  const problem = result.problems.join(" ") || WORDS.uploads.failed;
  return { problem: problem === WORDS.uploads.refusedType ? other : problem };
}

const ENDINGS = { picture: ".jpg,.jpeg,.png,.webp,.avif", document: ".pdf,.docx,.xlsx,.pptx" };

/** The file is kept in the course media and put on the slide as one step of Undo. Give this a `key` of the slide or the picture it is for. */
export function ChooseFile({ api, kind = "picture", object, panel, label, onPut }: {
  api: Pick<EditorApi, "slide" | "media" | "change" | "announce">;
  kind?: "picture" | "document";
  /** The picture another takes the place of. Left out, a new picture or button goes on the slide, or in the panel named. */
  object?: string;
  panel?: string;
  label: string;
  /** Run once it is on the slide, unless the person has gone elsewhere by then. */
  onPut?: () => void;
}) {
  const { slide, media, change, announce } = api;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // A large file takes a moment, and the person may have opened another slide.
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const put = async (file: File | null) => {
    setBusy(true); setProblem(null);
    const added = await addFile(media, file, [kind]);
    setBusy(false);
    if (!added) return;
    if ("problem" in added) { setProblem(added.problem); announce(added.problem); return; }
    const to = { slide: slide.id, item: added.item, ...(panel ? { panel } : {}) };
    const tried = change(kind === "document" ? { do: "use-document", ...to } : { do: "use-picture", ...to, ...(object ? { object } : {}) });
    setProblem(tried);
    if (!tried && here.current) onPut?.();
  };
  return <>
    <button type="button" className="sb-button" aria-disabled={busy || undefined} aria-describedby={problem ? `${id}-problem` : undefined}
      onClick={() => { if (busy) return; if (media.adding === "field") input.current?.click(); else void put(null); }}>{busy ? WORDS.media.adding : label}</button>
    {media.adding === "field" ? <input ref={input} type="file" accept={ENDINGS[kind]} className="sr-only" tabIndex={-1} aria-hidden="true"
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void put(file); }} /> : null}
    <Problem id={`${id}-problem`} text={problem} />
  </>;
}
