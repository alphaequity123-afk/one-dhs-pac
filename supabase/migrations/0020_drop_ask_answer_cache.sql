-- Nothing about a question or an answer is stored (owner, 2026-11-16; reaffirmed 2026-12-09).
-- 0019 added a table that would have held question and answer text. It was never enabled
-- and never held a row. The table is removed so no later change can quietly fill it.
drop table if exists ask_answer_cache;
