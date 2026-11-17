export function Unavailable({ what }: { what: string }) {
  return <div className="shell"><h1>{what} is temporarily unavailable</h1><div className="notice" role="status">Please try again later. If the problem continues, <a href="/support">open Help and Support</a>.</div></div>;
}
