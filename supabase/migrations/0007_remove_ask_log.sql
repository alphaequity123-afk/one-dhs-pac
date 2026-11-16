-- Owner decision 2026-11-16: Ask keeps no record of questions or answers. The program's promise is that nobody's
-- learning or questions are counted or stored, not even as anonymous totals. This removes the table and every row.
drop table if exists ask_log;
