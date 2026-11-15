export function Unavailable({ what }: { what: string }) {
  return <div className="shell"><div className="notice" role="status"><strong>{what} is temporarily unavailable.</strong> Please try again later. If the problem continues, contact the program owner.</div></div>;
}
