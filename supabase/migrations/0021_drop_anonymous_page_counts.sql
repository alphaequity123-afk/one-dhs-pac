-- Learning is never counted, not even as anonymous totals (owner, 2026-11-15; reaffirmed 2026-12-09).
-- 0017 added monthly counts of page visits and of answers to "How useful was this for your work?".
-- Counting which pages people open is counting what they read, so it is removed and the promise stands
-- as written. The feedback a person chooses to send about a page (quality_feedback) is untouched: that
-- evaluates the response, not the reader.
drop table if exists page_visits;
drop table if exists page_pulse;
