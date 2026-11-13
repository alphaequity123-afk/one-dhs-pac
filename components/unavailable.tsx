export function Unavailable({ what }: { what: string }) {
  return <div className="shell"><div className="notice" role="status"><strong>{what} is not available yet.</strong> The knowledge base is not connected in this environment.</div></div>;
}
