/**
 * Follow-through for the Practice Companion. Everything here is a pure function over the person's
 * own open workspace: nothing is stored, sent or scheduled on a server. Reminders leave the
 * application only as a calendar file the person chooses to download and open.
 */
import { currentUnit } from '../unit';

export type FollowUp = { id: string; page: string; area: string; question: string; finding: string; owner: string; status: 'Open' | 'Ready to discuss' | 'Follow-up needed' | 'Closed'; note: string; due?: string };

export const POLICY_STAGES = ['Scope', 'Sources and requirements', 'Impact', 'Options', 'Implementation', 'Evaluation'] as const;
export const stageDoneKey = (stage: number) => `policy.stage.${stage}`;

/** The starting tasks for each stage, added when the stage before it is marked done. */
export const STAGE_TASKS: ReadonlyArray<readonly string[]> = [
  [],
  ['Trace each proposed requirement to its current statute, rule or manual source, with its effective date.', 'List what still needs confirmation and which role can confirm it.'],
  ['Name who is affected, including people who use another language, live in rural areas or rely on family caregivers.', 'Gather aggregate data for the groups affected and note where counts are too small to report.', 'Plan how people receiving services and their families will be heard before options are set.'],
  ['Describe at least two options, including making no change.', 'Estimate low, middle and high costs for each option and who would pay them.', 'Note the effect of each option on continuity of services and on paperwork for people and families.'],
  ['Confirm the handoff steps and the role that responds when someone raises a concern.', 'Check readiness with counties, Tribal Nations, providers and managed care organizations.', 'Publish verified pathways for help, review or appeal before the change starts.'],
  ['Record the baseline and its measurement period before the change takes effect.', 'Choose the indicators to follow and note whose experience they might miss.'],
];

export const TASK_DAYS = 14;
export const EVALUATION_CHECK_DAYS = 90;
export const EVALUATION_CHECK_ID = 'auto-evaluation-check-in';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Add whole days to a YYYY-MM-DD date, in calendar terms (no time zone drift). */
export function addDays(date: string, days: number) {
  if (!DATE.test(date)) throw new Error('Use a date in the form YYYY-MM-DD.');
  const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Today's date where the person is, as YYYY-MM-DD. */
export const localToday = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/**
 * The follow-ups to add when a stage is marked done: the next stage's starting tasks, due in two
 * weeks, and after Implementation an evaluation check-in at 90 days. Items already in the list
 * (by id) are never added twice, so marking, unmarking and marking again is safe.
 */
export function tasksForCompletedStage(stage: number, today: string, existing: readonly FollowUp[]): FollowUp[] {
  if (!Number.isInteger(stage) || stage < 0 || stage >= POLICY_STAGES.length) return [];
  const have = new Set(existing.map(i => i.id));
  const next = stage + 1;
  const items: FollowUp[] = (STAGE_TASKS[next] ?? []).map((question, n) => ({
    id: `auto-stage-${next}-${n}`, page: `Policy planning: ${POLICY_STAGES[next]}`, area: 'Next stage', question, finding: '', owner: '', status: 'Open', note: '', due: addDays(today, TASK_DAYS),
  }));
  if (stage === 4) items.push({
    id: EVALUATION_CHECK_ID, page: 'Policy planning: Evaluation', area: 'Check-in after the change', finding: '', owner: '', status: 'Open', note: '', due: addDays(today, EVALUATION_CHECK_DAYS),
    question: 'Evaluation check-in: compare the indicators with the baseline, ask people receiving services and families what changed, and decide whether to adjust.',
  });
  return items.filter(i => !have.has(i.id));
}

export type DueState = 'closed' | 'overdue' | 'soon' | 'later' | 'none';
/** Where a follow-up stands against its due date. "Soon" is today through the next seven days. */
export function dueState(item: Pick<FollowUp, 'status' | 'due'>, today: string): DueState {
  if (item.status === 'Closed') return 'closed';
  if (!item.due || !DATE.test(item.due)) return 'none';
  if (item.due < today) return 'overdue';
  return item.due <= addDays(today, 7) ? 'soon' : 'later';
}

export const DUE_LABEL: Record<DueState, string> = { closed: 'Closed', overdue: 'Overdue', soon: 'Due within a week', later: 'Due later', none: 'No due date' };

/** Open items first by due date (overdue at the top), then items without a date, then closed items. */
export function byDue(items: readonly FollowUp[], today: string) {
  const rank: Record<DueState, number> = { overdue: 0, soon: 1, later: 2, none: 3, closed: 4 };
  return [...items].sort((a, b) => rank[dueState(a, today)] - rank[dueState(b, today)] || (a.due ?? '').localeCompare(b.due ?? ''));
}

export function dueSummary(items: readonly FollowUp[], today: string) {
  const s = { overdue: 0, soon: 0, later: 0, none: 0, closed: 0 };
  for (const i of items) s[dueState(i, today)]++;
  return s;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Fold a content line at 75 characters, as the calendar format requires. */
function fold(line: string) {
  const out: string[] = []; let rest = line;
  while (rest.length > 75) { out.push(rest.slice(0, 75)); rest = ' ' + rest.slice(75); }
  out.push(rest); return out.join('\r\n');
}

/**
 * An iCalendar file with one all-day event per open follow-up that has a due date, each with a
 * reminder the day before. Opening it adds the dates to the person's own calendar.
 */
export function calendarFile(items: readonly FollowUp[], stamp = new Date()) {
  const now = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const events = items.filter(i => i.status !== 'Closed' && i.due && DATE.test(i.due)).flatMap(i => {
    const day = i.due!.replace(/-/g, ''), next = addDays(i.due!, 1).replace(/-/g, '');
    const summary = `Follow up: ${i.question}`.slice(0, 200);
    const description = [i.page, i.area, i.owner && `Responsible role: ${i.owner}`, i.note].filter(Boolean).join('\n');
    return ['BEGIN:VEVENT', `UID:${i.id.replace(/[^A-Za-z0-9-]/g, '')}@practice-companion`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${esc(summary)}`, ...(description ? [`DESCRIPTION:${esc(description)}`] : []), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${currentUnit().short}//Practice Companion//EN`, 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
