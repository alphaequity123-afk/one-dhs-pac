import { Journal } from "@/components/journal";
import { currentUnit } from "@/lib/unit";

export const metadata = { title: "Your journal", robots: { index: false } };

/** A person's own journal. Everything on this page runs in their browser; the server sends only the empty page. */
export default function JournalPage() {
  return <div className="shell"><Journal unit={currentUnit().id} /></div>;
}
