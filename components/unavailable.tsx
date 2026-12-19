export function Unavailable({ what }: { what: string }) {
  return <div className="shell" data-unavailable><h1>{what} isn’t available right now</h1><div className="notice" role="status">Try again later, or visit <a href="/support">Help and Support</a> if you need a hand.</div></div>;
}
