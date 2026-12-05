import { describe, expect, it } from 'vitest';
import { addDays, byDue, calendarFile, dueState, dueSummary, stageDoneKey, tasksForCompletedStage, type FollowUp } from '@/lib/manual-companion/automation';
import { importWorkspace, emptyWorkspace } from '@/lib/manual-companion/workspace';

const item = (id: string, due: string | undefined, status: FollowUp['status'] = 'Open'): FollowUp => ({ id, page: 'p', area: 'a', question: `Question ${id}`, finding: '', owner: '', status, note: '', ...(due === undefined ? {} : { due }) });

describe('policy stage follow-through', () => {
  it('adds the next stage tasks due in two weeks, once', () => {
    const first = tasksForCompletedStage(0, '2026-11-27', []);
    expect(first.map(i => i.id)).toEqual(['auto-stage-1-0', 'auto-stage-1-1']);
    expect(first.every(i => i.due === '2026-12-11' && i.status === 'Open' && i.page === 'Policy planning: Sources and requirements')).toBe(true);
    expect(tasksForCompletedStage(0, '2026-11-28', first)).toEqual([]);
  });
  it('adds a 90-day evaluation check-in after implementation, and nothing after evaluation', () => {
    const items = tasksForCompletedStage(4, '2026-11-27', []);
    expect(items.find(i => i.id === 'auto-evaluation-check-in')?.due).toBe('2027-02-25');
    expect(items.filter(i => i.id.startsWith('auto-stage-5-'))).toHaveLength(2);
    expect(tasksForCompletedStage(5, '2026-11-27', [])).toEqual([]);
    expect(tasksForCompletedStage(9, '2026-11-27', [])).toEqual([]);
    expect(stageDoneKey(2)).toBe('policy.stage.2');
  });
  it('counts calendar days across month and leap-year ends', () => {
    expect(addDays('2027-12-25', 14)).toBe('2028-01-08');
    expect(addDays('2028-02-20', 10)).toBe('2028-03-01');
    expect(() => addDays('11/27/2026', 1)).toThrow();
  });
});

describe('due dates', () => {
  const today = '2026-11-27';
  it('classifies and sorts items by due date', () => {
    const list = [item('later', '2026-12-30'), item('none', undefined), item('closed', '2026-11-01', 'Closed'), item('soon', '2026-12-04'), item('overdue', '2026-11-26')];
    expect(list.map(i => dueState(i, today))).toEqual(['later', 'none', 'closed', 'soon', 'overdue']);
    expect(byDue(list, today).map(i => i.id)).toEqual(['overdue', 'soon', 'later', 'none', 'closed']);
    expect(dueSummary(list, today)).toEqual({ overdue: 1, soon: 1, later: 1, none: 1, closed: 1 });
    expect(dueState(item('today', today), today)).toBe('soon');
  });
  it('writes a calendar file for open dated items only, escaped and folded, with a reminder', () => {
    const ics = calendarFile([item('a', '2026-12-04'), item('b', undefined), item('c', '2026-12-05', 'Closed'), { ...item('d', '2026-12-06'), question: 'Check rates; counties, Tribal Nations\nand providers ' + 'x'.repeat(120) }], new Date('2026-11-27T12:00:00Z'));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261204');
    expect(ics).toContain('DTEND;VALUE=DATE:20261205');
    expect(ics).toContain('TRIGGER:-P1D');
    expect(ics).toContain('Check rates\\; counties\\, Tribal Nations\\nand');
    expect(ics.split('\r\n').every(line => line.length <= 75)).toBe(true);
    expect(ics).not.toContain('Question c');
  });
});

describe('saved workspaces', () => {
  it('keeps due dates, still opens older files without them, and rejects malformed dates', () => {
    const ws = { ...emptyWorkspace(), issues: [{ ...item('x', '2026-12-04') }] };
    expect(importWorkspace(JSON.stringify(ws)).issues[0].due).toBe('2026-12-04');
    const old = { ...emptyWorkspace(), issues: [{ id: 'y', page: '', area: '', question: 'q', finding: '', owner: '', status: 'Open', note: '' }] };
    expect(importWorkspace(JSON.stringify(old)).issues[0].due).toBeUndefined();
    expect(() => importWorkspace(JSON.stringify({ ...ws, issues: [{ ...item('z', 'next week') }] }))).toThrow();
  });
});
