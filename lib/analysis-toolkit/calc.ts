/** Practice calculations for the analysis toolkit. Aggregate inputs only; never person-level records. */
import { wilson } from '@/lib/manual-companion/analysis';

export type Row = Record<string, string>;

/** Rows that have an entry in the named column, each with its number as shown on screen (blank rows keep their place). */
function numbered(rows: Row[], column: string): Array<{ r: Row; n: number }> {
  return rows.map((r, i) => ({ r, n: i + 1 })).filter(({ r }) => (r[column] || '').trim());
}

/** Parse an optional number. Blank stays unknown (null). Throws a readable message for bad input. */
export function num(value: string | undefined, label = 'this value', opts: { min?: number; max?: number; integer?: boolean } = {}): number | null {
  const s = (value ?? '').trim().replaceAll(',', '');
  if (!s) return null;
  // Plain decimal numbers only: Number() would also read "0x10" as 16 and "1e3" as 1000.
  const n = /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  const min = opts.min ?? 0, max = opts.max ?? 1e12;
  if (!Number.isFinite(n) || n < min || n > max || (opts.integer && !Number.isSafeInteger(n))) {
    throw new Error(`Check ${label}: use ${opts.integer ? 'a whole number' : 'a number'} from ${min.toLocaleString()} to ${max.toLocaleString()}.`);
  }
  return n;
}
const money = (n: number) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const pct = (n: number, d = 1) => (100 * n).toFixed(d) + '%';
export { money, pct };

// ---------------- Needs assessment ----------------
export type NeedResult = { need: string; gap: string; gapShare: number | null; priority: number | null; note: string };
/** Gap between current and desired; priority = gap share (0–1, capped) × severity (1–5) × 20, giving 0–100. */
export function needsPriority(rows: Row[]): NeedResult[] {
  return numbered(rows, 'need').map(({ r, n }) => {
    const label = `row ${n}`;
    const cur = num(r.current, `current level in ${label}`, { min: -1e12 });
    const des = num(r.desired, `desired level in ${label}`, { min: -1e12 });
    const sev = num(r.severity, `severity in ${label}`, { min: 1, max: 5, integer: true });
    if (cur === null || des === null) return { need: r.need, gap: 'Add current and desired levels', gapShare: null, priority: null, note: '' };
    const gap = des - cur;
    const unmet = Math.max(0, r.direction === 'Lower' ? cur - des : des - cur);
    const share = unmet === 0 ? 0 : des === 0 ? null : Math.min(1, unmet / Math.abs(des));
    const priority = share === null || sev === null ? null : Math.round(share * sev * 20);
    return { need: r.need, gap: `${gap > 0 ? '+' : ''}${+gap.toFixed(2)} ${r.unit || ''}`.trim(), gapShare: share, priority, note: unmet === 0 ? 'Target met or exceeded in the chosen direction.' : share === null ? 'A zero target cannot produce a relative gap score. Review the absolute gap and severity.' : sev === null ? 'Add a severity rating to compare this need.' : 'Discussion score only; compare measures with compatible scales.' };
  }).sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1));
}

// ---------------- Cost-benefit analysis ----------------
export type Scenario = 'low' | 'mid' | 'high';
export type CbaResult = { scenario: Scenario; pvCosts: number; pvBenefits: number; npv: number; bcr: number | null; missing: number };
export function presentValue(amount: number, year: number, rate: number) { return amount / Math.pow(1 + rate, year); }
/**
 * NPV = Σ (benefits_t − costs_t) / (1 + r)^t. Each row is a cost or benefit in a given year (0 = now).
 * Blank estimates are counted as missing and excluded, never treated as zero silently.
 */
export function costBenefit(rows: Row[], ratePercent: string): CbaResult[] {
  const r = num(ratePercent, 'the discount rate', { max: 20 });
  if (r === null) throw new Error('Add a discount rate. Use the rate your budget or finance office specifies.');
  return (['low', 'mid', 'high'] as Scenario[]).map(s => {
    let pc = 0, pb = 0, missing = 0;
    numbered(rows, 'item').forEach(({ r: x, n }) => {
      const year = num(x.year, `year in row ${n}`, { max: 50, integer: true });
      if (x.kind !== 'Cost' && x.kind !== 'Benefit') throw new Error(`Choose Cost or Benefit in row ${n}.`);
      const v = num(x[s], `${s} estimate in row ${n}`);
      if (v === null || year === null) { missing++; return; }
      const p = presentValue(v, year, r / 100);
      if (x.kind === 'Benefit') pb += p; else pc += p;
    });
    return { scenario: s, pvCosts: pc, pvBenefits: pb, npv: pb - pc, bcr: pc > 0 ? pb / pc : null, missing };
  });
}

// ---------------- Cost-effectiveness analysis ----------------
export type CeaResult = { option: string; cost: number | null; outcomes: number | null; perOutcome: string; incremental: string; dominated: boolean };
/** Cost per outcome for each option and the incremental cost per added outcome versus the first (comparison) option. */
export function costEffectiveness(rows: Row[]): CeaResult[] {
  const list = numbered(rows, 'option').map(({ r, n }) => ({ option: r.option, cost: num(r.cost, `cost in row ${n}`), outcomes: num(r.outcomes, `outcomes in row ${n}`) }));
  const base = list[0];
  return list.map((o, i) => {
    const perOutcome = o.cost !== null && o.outcomes ? money(o.cost / o.outcomes) + ' per outcome' : o.outcomes === 0 ? 'No outcomes recorded' : 'Add cost and outcomes';
    let incremental = i === 0 ? 'Comparison option' : 'Add cost and outcomes';
    let dominated = false;
    if (i > 0 && base && o.cost !== null && o.outcomes !== null && base.cost !== null && base.outcomes !== null) {
      const dc = o.cost - base.cost, de = o.outcomes - base.outcomes;
      if (de === 0 && dc === 0) incremental = 'Same cost and same number of outcomes as the comparison';
      else if (de === 0 && dc < 0) incremental = `Saves ${money(-dc)} with the same number of outcomes`;
      else if (de <= 0 && dc >= 0) { incremental = 'Costs the same or more for the same or fewer outcomes than the comparison'; dominated = true; }
      else if (de > 0 && dc <= 0) incremental = 'More outcomes for the same or less cost than the comparison';
      else if (de > 0) incremental = money(dc / de) + ' for each added outcome';
      else incremental = `Saves ${money(-dc)} with ${Math.abs(de)} fewer outcomes; a judgment call`;
    }
    return { ...o, perOutcome, incremental, dominated };
  });
}

// ---------------- Stakeholder analysis ----------------
export type Quadrant = 'Partner closely' | 'Keep satisfied' | 'Keep informed and involved' | 'Monitor and keep the door open';
/** Influence and interest on 1–5 scales. 3 and above counts as high. */
export function quadrant(influence: number, interest: number): Quadrant {
  const hi = influence >= 3, ii = interest >= 3;
  return hi && ii ? 'Partner closely' : hi ? 'Keep satisfied' : ii ? 'Keep informed and involved' : 'Monitor and keep the door open';
}
export function stakeholders(rows: Row[]) {
  return numbered(rows, 'name').map(({ r, n }) => {
    const inf = num(r.influence, `influence in row ${n}`, { min: 1, max: 5, integer: true });
    const int = num(r.interest, `interest in row ${n}`, { min: 1, max: 5, integer: true });
    const affected = r.affected === 'Yes';
    return { n, name: r.name, influence: inf, interest: int, affected, quadrant: inf !== null && int !== null ? quadrant(inf, int) : null,
      flag: affected && inf !== null && inf < 3 ? 'Directly affected with little formal influence. Plan how their voice shapes the decision, not only how they are informed.' : '' };
  });
}

// ---------------- Benchmarking ----------------
export function benchmark(rows: Row[], benchmarkValue: string, higherIsBetter: boolean) {
  const b = num(benchmarkValue, 'the benchmark', { min: -1e12 });
  const list = numbered(rows, 'unit').map(({ r, n }) => ({ unit: r.unit, period: r.period || '', value: num(r.value, `value in row ${n}`, { min: -1e12 }) }));
  const ranked = [...list].filter(x => x.value !== null).sort((a, z) => higherIsBetter ? z.value! - a.value! : a.value! - z.value!);
  return list.map(x => ({ ...x,
    rank: x.value === null ? null : ranked.findIndex(r => r.value === x.value) + 1,
    difference: x.value === null || b === null ? null : x.value - b,
    meets: x.value === null || b === null ? null : higherIsBetter ? x.value >= b : x.value <= b,
    ofBenchmark: x.value === null || b === null || b === 0 ? null : x.value / b }));
}

// ---------------- Equity data dashboard ----------------
export type EquityRow = { group: string; rate: number | null; low: number | null; high: number | null; display: string; ratio: string; hidden: boolean };
/** Rates by group with Wilson 95% ranges and a ratio to a chosen reference group. Small counts are hidden. */
export function equityRates(rows: Row[], reference: string, threshold: number): EquityRow[] {
  const list = rows.filter(r => (r.group || '').trim()).map((r, i) => ({ group: r.group.trim(), x: num(r.numerator, `numerator for ${r.group}`, { integer: true }), n: num(r.denominator, `denominator for ${r.group}`, { integer: true }) }));
  for (const g of list) if (g.x !== null && g.n !== null && g.x > g.n) throw new Error(`For ${g.group}, the number reaching the outcome cannot exceed the group total.`);
  const hide = (x: number | null, n: number | null) => x === null || n === null || n < threshold || (x > 0 && x < threshold) || (n - x > 0 && n - x < threshold);
  const ref = list.find(g => g.group === reference);
  const refRate = ref && !hide(ref.x, ref.n) && ref.n ? ref.x! / ref.n : null;
  return list.map(g => {
    if (g.x === null || g.n === null) return { group: g.group, rate: null, low: null, high: null, display: 'Not provided', ratio: '—', hidden: false };
    if (hide(g.x, g.n)) return { group: g.group, rate: null, low: null, high: null, display: `Hidden: fewer than ${threshold} in a count`, ratio: '—', hidden: true };
    const w = wilson(g.x, g.n)!;
    const ratio = g.group === reference ? 'Reference group' : refRate ? (w[0] / refRate).toFixed(2) : refRate === 0 ? 'Reference rate is 0' : 'Choose a reference group with visible counts';
    return { group: g.group, rate: w[0], low: w[1], high: w[2], display: `${pct(w[0])} (95% range ${pct(w[1])}–${pct(w[2])})`, ratio, hidden: false };
  });
}

// ---------------- KPI / performance dashboard ----------------
export type KpiStatus = 'Target met' | 'Progress toward target' | 'No change' | 'Moving away from target' | 'Baseline equals target' | 'Add values';
/** Describes numeric progress only. Without a dated expected trajectory, it cannot judge whether work is on schedule. */
export function kpiStatus(baseline: string, target: string, current: string): { status: KpiStatus; progress: number | null } {
  const b = num(baseline, 'baseline', { min: -1e12 }), t = num(target, 'target', { min: -1e12 }), c = num(current, 'current value', { min: -1e12 });
  if (b === null || t === null || c === null) return { status: 'Add values', progress: null };
  if (t === b) return { status: c === t ? 'Target met' : 'Baseline equals target', progress: null };
  const p = (c - b) / (t - b);
  return { status: p >= 1 ? 'Target met' : p > 0 ? 'Progress toward target' : p === 0 ? 'No change' : 'Moving away from target', progress: p };
}

// ---------------- RE-AIM ----------------
export function reaimShare(numerator: string, denominator: string, label: string): string {
  const x = num(numerator, `${label} count`, { integer: true }), n = num(denominator, `${label} total`, { integer: true });
  if (x === null || n === null) return 'Add counts';
  if (n === 0) return 'Total is 0';
  if (x > n) throw new Error(`${label}: the count cannot exceed the total.`);
  return pct(x / n);
}

// ---------------- Results-Based Accountability ----------------
export function curve(baseline: string, current: string, forecast: string, higherIsBetter: boolean): string {
  const b = num(baseline, 'baseline', { min: -1e12 }), c = num(current, 'current', { min: -1e12 }), f = num(forecast, 'forecast', { min: -1e12 });
  if (b === null || c === null) return 'Add a baseline and a current value to see the trend.';
  const better = higherIsBetter ? c > b : c < b;
  let s = `Moved from ${b} to ${c}: ${c === b ? 'no change' : better ? 'in the desired direction' : 'away from the desired direction'}.`;
  if (f !== null) { const beat = higherIsBetter ? c > f : c < f; s += ` Compared with the forecast of ${f} if nothing changed, the curve is ${c === f ? 'on the forecast' : beat ? 'turning' : 'not yet turning'}.`; }
  return s;
}

// ---------------- Map classes ----------------
/** Five quantile classes for a choropleth. Returns class breaks (upper bounds). */
export function quantileBreaks(values: number[], k = 5): number[] {
  const v = [...values].filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return [];
  return [...new Set(Array.from({ length: k }, (_, i) => v[Math.min(v.length - 1, Math.ceil(((i + 1) * v.length) / k) - 1)]))];
}
export function classOf(value: number, breaks: number[]): number { const i = breaks.findIndex(b => value <= b); return i < 0 ? breaks.length - 1 : i; }
