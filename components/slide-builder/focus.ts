"use client";

/**
 * Keeping the keyboard's place. When a change removes, moves or turns off the control that had focus (deleting a
 * slide, moving an object to the back, undoing an added card), browsers drop focus to the page, and a keyboard or
 * screen reader user is lost. The editor keeps track of the last control that had focus and, when focus drops to the
 * page after a key press or a click, puts it back:
 *
 * 1. on the same control, when it is still there and usable (a reordered row);
 * 2. on a control with the same `data-focus-key`, when the part was drawn again (a slide moved to another section);
 * 3. on the next item after the one that went, or the one before it, preferring an item's `data-focus-first`;
 * 4. on the nearest part still there: what its `data-focus-home` names, or its first control.
 *
 * Inside an open dialog, focus stays in the dialog. A mouse click on empty space is left alone.
 */
import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Whether a control can take focus now: still on the page, shown, not turned off and not in a closed dialog. */
export function usable(node: Element | null | undefined): node is HTMLElement {
  if (!(node instanceof HTMLElement) || !node.isConnected) return false;
  if (node.matches(":disabled") || node.closest("[inert], [hidden]")) return false;
  const dialog = node.closest("dialog");
  if (dialog && !dialog.open) return false;
  return node.getClientRects().length > 0;
}

/** The first control in a part that can take focus: its `data-focus-first` when it has one. */
export function firstUsable(container: Element): HTMLElement | null {
  const preferred = container.matches("[data-focus-first]") ? container : container.querySelector("[data-focus-first]");
  if (usable(preferred)) return preferred;
  if (container.matches(FOCUSABLE) && usable(container)) return container as HTMLElement;
  for (const node of container.querySelectorAll(FOCUSABLE)) if (usable(node)) return node;
  return null;
}

/** Where a control was: it, its key, and each part around it with that part's neighbours at the time. */
export type Place = { node: HTMLElement; key: string | null; trail: { node: Element; next: Element | null; previous: Element | null }[] };

export function placeOf(node: HTMLElement, root: Element = document.body): Place {
  const trail: Place["trail"] = [];
  for (let at: Element | null = node; at && at !== root && at !== document.body; at = at.parentElement) {
    trail.push({ node: at, next: at.nextElementSibling, previous: at.previousElementSibling });
  }
  return { node, key: node.getAttribute("data-focus-key"), trail };
}

/** The control to focus for a place whose control may have gone (the steps above), or null. */
export function findPlace(place: Place, root: Element = document.body): HTMLElement | null {
  if (usable(place.node)) return place.node;
  if (place.key) {
    const same = document.querySelector(`[data-focus-key="${CSS.escape(place.key)}"]`);
    if (usable(same)) return same;
  }
  for (const [level, step] of place.trail.entries()) {
    if (level > 0 && step.node.isConnected) {
      const home = step.node.closest<HTMLElement>("[data-focus-home]");
      const named = home && root.contains(home) ? home.querySelector(home.dataset.focusHome!) : null;
      if (usable(named)) return named;
      const first = firstUsable(step.node);
      if (first) return first;
      continue;
    }
    for (const near of [step.next, step.previous]) {
      if (near?.isConnected) {
        const found = firstUsable(near);
        if (found) return found;
      }
    }
  }
  return firstUsable(root);
}

/** Puts focus back in `root` when a key press or click left it on the page. */
export function useFocusKeeper(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let place: Place | null = null;
    let pointer: { target: EventTarget | null; at: number } | null = null;
    const timers: number[] = [];
    const onFocus = (event: FocusEvent) => {
      const node = event.target;
      if (node instanceof HTMLElement && element.contains(node)) place = placeOf(node, element);
    };
    const check = () => {
      if (!place) return;
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) return;
      // A dialog that closed puts focus back itself.
      const dialog = place.node.closest("dialog");
      if (dialog && !dialog.open) return;
      // A click on empty space moves focus off on purpose.
      if (pointer && Date.now() - pointer.at < 2000 && usable(place.node) && !(pointer.target instanceof Node && place.node.contains(pointer.target))) return;
      const open = element.querySelector<HTMLDialogElement>("dialog[open]");
      let target = findPlace(place, open ?? element);
      if (open && target && !open.contains(target)) target = firstUsable(open);
      target?.focus();
    };
    const after = (event: Event) => {
      if (event.type === "pointerdown") { pointer = { target: event.target, at: Date.now() }; return; }
      if (event.type === "keydown") pointer = null;
      timers.push(window.setTimeout(check, 0), window.setTimeout(check, 150));
      if (timers.length > 20) timers.splice(0, timers.length - 20);
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerdown", after, true);
    document.addEventListener("click", after, true);
    document.addEventListener("keydown", after, true);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerdown", after, true);
      document.removeEventListener("click", after, true);
      document.removeEventListener("keydown", after, true);
      timers.forEach(timer => window.clearTimeout(timer));
    };
  }, [root]);
}

/** Says words in the open dialog's own live region, which screen readers hear while a modal dialog is open. */
export function sayInDialog(text: string) {
  const region = document.querySelector<HTMLElement>("dialog[open] [data-dialog-live]");
  if (!region) return;
  region.textContent = "";
  window.setTimeout(() => { region.textContent = text; }, 30);
}
