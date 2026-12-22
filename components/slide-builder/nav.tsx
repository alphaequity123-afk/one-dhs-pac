"use client";

/**
 * The way from one of the builder's screens to another. Where each screen has an address (a website) it is a link,
 * which a person can also open in a new tab. Where one page shows every screen it is a button. Either way the host
 * makes the move (lib/slides/host.ts), so no screen names an address.
 */
import type { MouseEvent, ReactNode } from "react";
import type { Place, SlideHost } from "@/lib/slides/host";

export function PlaceLink({ host, place, before, className, children, ...rest }: {
  host: Pick<SlideHost, "nav">;
  place: Place;
  /** Runs before the screen changes. Answering false keeps this screen. */
  before?: () => Promise<boolean> | boolean;
  className?: string;
  children: ReactNode;
  [data: `data-${string}`]: string | undefined;
}) {
  const address = host.nav.address(place);
  const go = async (event: MouseEvent<HTMLElement>) => {
    // A click that asks the browser for a new tab or window is left to the browser.
    if (address && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    if (before && !(await before())) return;
    host.nav.go(place);
  };
  return address
    ? <a href={address} className={className} onClick={event => { void go(event); }} {...rest}>{children}</a>
    : <button type="button" className={className ?? "sb-link-button sb-place"} onClick={event => { void go(event); }} {...rest}>{children}</button>;
}
