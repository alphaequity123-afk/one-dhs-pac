-- Anonymous page counts and the optional "How useful was this for your work?" question (owner decision 2026-12-02).
-- These count pages, never people: no names, accounts, IP addresses, cookies, device IDs, progress, completions,
-- downloads, questions or lesson answers. Counts are kept by calendar month, not by day, so a single visit cannot be
-- matched to a person's known activity, and the owner report shows no count under 10.
create table if not exists page_visits (
  month date not null check(month=date_trunc('month',month)::date),
  unit text not null check(unit in ('dsd','dhs')),
  target text not null check(length(target) between 1 and 240),
  visits integer not null check(visits>0),
  primary key(month,unit,target)
);

create table if not exists page_pulse (
  month date not null check(month=date_trunc('month',month)::date),
  unit text not null check(unit in ('dsd','dhs')),
  target text not null check(length(target) between 1 and 240),
  answer text not null check(answer in ('very','somewhat','not_yet')),
  responses integer not null check(responses>0),
  primary key(month,unit,target,answer)
);
