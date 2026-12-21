import type { MovedKind } from "@/lib/legacy-addresses";

const WHAT: Record<MovedKind, string> = {
  course: "course",
  reading: "reading",
  resource: "resource",
  policy: "policy summary",
  podcast: "recording",
};

/** The kind named in `?moved=` on Learn or the Library, when it is one this note knows. */
export function movedKind(value: unknown): MovedKind | undefined {
  return typeof value === "string" && Object.hasOwn(WHAT, value) ? value as MovedKind : undefined;
}

/**
 * Shown on Learn or the Library when an address from the earlier version of the program had no page here
 * (lib/legacy-addresses.ts), so the reader knows why they landed on a list and can carry on.
 */
export function MovedNote({ kind, searched }: { kind: MovedKind | undefined; searched: boolean }) {
  if (!kind) return null;
  return <p className="notice" role="status">
    The link you followed points to a {WHAT[kind]} from an earlier version of this program, and it does not have a page of its own here.
    {searched ? " The closest matches by name are below." : ""} You can browse or search from here, or bring your question to Ask.
  </p>;
}
