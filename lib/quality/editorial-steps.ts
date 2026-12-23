import type postgres from "postgres";
import { countedTarget } from "./tallies";

/**
 * Review and approval dates for one item at a time (supabase/migrations/0025_editorial_steps.sql). Only the owner's
 * quality page and its actions may use this file or its table; tests/editorial-steps.test.ts checks that. It measures
 * the wait before a step, never a person: roles are fixed names and no name is stored.
 */
export type EditorialStep = {
  id: string; title: string; page: string | null;
  asked_on: string; reviewed_on: string | null; needed_changes: boolean | null; approved_on: string | null;
  /** The date the library already holds for a published resource. Not stored with the steps. */
  published_on: string | null;
};
export type EditorialRecord = { state: "ready" | "missing" | "failed"; items: EditorialStep[] };

/** The table is added by a migration, so a page that runs before it has nothing to show rather than an error. */
export async function readEditorialSteps(db: postgres.Sql): Promise<EditorialRecord> {
  try {
    const [found] = await db<Array<{ ready: boolean }>>`select to_regclass('editorial_steps') is not null as ready`;
    if (found?.ready !== true) return { state: "missing", items: [] };
    const items = await db<EditorialStep[]>`select s.id,s.title,s.page,to_char(s.asked_on,'YYYY-MM-DD') as asked_on,to_char(s.reviewed_on,'YYYY-MM-DD') as reviewed_on,
      s.needed_changes,to_char(s.approved_on,'YYYY-MM-DD') as approved_on,
      (select to_char(r.published_at at time zone 'America/Chicago','YYYY-MM-DD') from resources r where s.page like '/r/%' and r.slug=substr(s.page,4) and r.status='published') as published_on
      from editorial_steps s order by s.asked_on,s.title`;
    return { state: "ready", items: Array.from(items) };
  } catch (error) {
    console.error("editorial steps could not be read:", error instanceof Error ? error.message : error);
    return { state: "failed", items: [] };
  }
}

/** A real calendar date that is not in the future. The early limit only catches a mistyped year. */
export function stepDate(value: unknown, today: string): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "2020-01-01" || value > today) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** An item's page address: a path, or a full address reduced to its path. Null when it is not a page of the application. */
export function itemPage(value: string): string | null {
  let path = value.trim();
  if (/^https?:\/\//i.test(path)) {
    try { path = new URL(path).pathname; } catch { return null; }
  }
  return countedTarget(path);
}

export const daysBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));

/** The middle value: half the waits were shorter and half were longer. One long wait does not move it much. */
export function middle(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export function editorialWaits(items: EditorialStep[], today: string) {
  const forReview = items.filter(item => !item.reviewed_on).map(item => ({ ...item, waited: daysBetween(item.asked_on, today) }));
  const forApproval = items.filter(item => item.reviewed_on && !item.approved_on).map(item => ({ ...item, waited: daysBetween(item.reviewed_on!, today) }));
  const longestFirst = (a: { waited: number }, b: { waited: number }) => b.waited - a.waited;
  const reviewed = items.filter(item => item.reviewed_on).map(item => daysBetween(item.asked_on, item.reviewed_on!));
  const approved = items.filter(item => item.reviewed_on && item.approved_on);
  return {
    forReview: forReview.sort(longestFirst),
    forApproval: forApproval.sort(longestFirst),
    approved: approved.sort((a, b) => b.approved_on!.localeCompare(a.approved_on!)),
    review: { middle: middle(reviewed), items: reviewed.length },
    approval: { middle: middle(approved.map(item => daysBetween(item.reviewed_on!, item.approved_on!))), items: approved.length },
  };
}
