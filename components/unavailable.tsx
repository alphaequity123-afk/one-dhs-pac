export function Unavailable({ what }: { what: string }) {
  return <div className="shell"><div className="notice" role="status"><strong>{what} is temporarily unavailable.</strong> Please try again shortly, or <a href="/">return to the home page</a> to explore another area. If the problem continues, the program owner can help.</div></div>;
}
