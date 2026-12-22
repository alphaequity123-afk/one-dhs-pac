"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Opens and closes a native dialog with the page, and gives focus back to what opened it once it closes. `first`
 * names where focus starts inside it; without it the browser chooses the first control.
 */
export function useDialog(open: boolean, first?: string) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      element.showModal();
      if (first) element.querySelector<HTMLElement>(first)?.focus();
    }
    if (!open && element.open) element.close();
  }, [open, first]);
  /** Call when the dialog has closed. A step that moves focus on purpose (with focusSoon) still wins, as it runs later. */
  const giveBack = () => {
    const back = opener.current;
    opener.current = null;
    requestAnimationFrame(() => { if (back?.isConnected && !back.closest("dialog:not([open])")) back.focus(); });
  };
  return { dialog, giveBack };
}

export type Ask = {
  title: string;
  body: string;
  yes: string;
  act: () => void;
  /** A second way forward, such as "Keep both" beside "Replace the kept one". */
  also?: { label: string; act: () => void };
  /** The words of the button that changes nothing. */
  no?: string;
};

/**
 * A question before something that cannot be taken back by Undo, or that removes a lot at once. Focus starts on the
 * button that changes nothing, so Enter pressed by habit loses nothing.
 */
export function Confirm({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
  const { dialog, giveBack } = useDialog(Boolean(ask), '[data-confirm="no"]');
  // Each question has ids of its own: the builder and an open lesson can each have one on the page.
  const id = useId();
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={() => { giveBack(); onClose(); }}>
    <h2 id={`${id}-title`}>{ask?.title}</h2>
    <p id={`${id}-body`}>{ask?.body}</p>
    <div className="cb-row">
      <button type="button" className="cb-small cb-strong" data-confirm="yes" onClick={() => { ask?.act(); dialog.current?.close(); }}>{ask?.yes}</button>
      {ask?.also ? <button type="button" className="cb-small cb-strong" data-confirm="also" onClick={() => { ask.also!.act(); dialog.current?.close(); }}>{ask.also.label}</button> : null}
      <button type="button" className="cb-small" data-confirm="no" onClick={() => dialog.current?.close()}>{ask?.no ?? "Keep it as it is"}</button>
    </div>
  </dialog>;
}

/** A dialog with a heading of its own, for a panel such as a course's versions. */
export function Panel({ open, title, id, onClose, children, status, first }: { open: boolean; title: string; id: string; onClose: () => void; children: ReactNode; status?: string; first?: string }) {
  const { dialog, giveBack } = useDialog(open, first);
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby={id} onClose={() => { giveBack(); onClose(); }}>
    <div className="cb-dialog-head">
      <h2 id={id} tabIndex={-1}>{title}</h2>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    {/* The rest of the page is set aside while a dialog is open, so what happens here is announced here too. */}
    {status !== undefined ? <p className="cb-status" role="status" aria-live="polite">{status}</p> : null}
    {open ? children : null}
  </dialog>;
}
