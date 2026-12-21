-- Page visit totals (owner decision, 2026-12-21, reversing 0021). They count pages, never people: no names, accounts,
-- IP addresses, cookies, device IDs, search words, progress, completions, questions or answers. Counts are kept by
-- calendar month, not by day, so a single visit cannot be matched to a person's known activity, and the owner report
-- shows no count under 10. Kept for 24 months.
create table if not exists page_visits (
  month date not null check(month=date_trunc('month',month)::date),
  unit text not null check(unit in ('dsd','dhs')),
  target text not null check(length(target) between 1 and 240),
  visits integer not null check(visits>0),
  primary key(month,unit,target)
);
