/**
 * Tables and charts in the course builder: the changes an author makes to a table's rows and columns, a spreadsheet
 * pasted into it, and numbers typed as they read. Each change gives the table whole, so the editor makes it as one
 * step (`tableAction`).
 */
import { TABLE_COLUMNS, TABLE_ROWS } from "@/lib/courses/schema";
import type { Action, Path, Target } from "./draft";

export type Table = { columns: string[]; rows: string[][] };

/** The change that puts `table` in place of the block's columns and rows, as one step named `name`. */
export const tableAction = (target: Target, table: Table, name: string): Action =>
  ({ type: "batch", name, actions: [{ type: "set", target, path: ["columns"], value: table.columns }, { type: "set", target, path: ["rows"], value: table.rows }] });

const moved = <T,>(list: T[], index: number, by: -1 | 1): T[] => {
  const copy = [...list], to = index + by;
  if (to < 0 || to >= copy.length) return copy;
  [copy[index], copy[to]] = [copy[to], copy[index]];
  return copy;
};

/** A new empty row at `at`, or a new empty column. Null at the most a table holds. */
export function addRow(table: Table, at = table.rows.length): Table | null {
  if (table.rows.length >= TABLE_ROWS) return null;
  const rows = [...table.rows];
  rows.splice(at, 0, table.columns.map(() => ""));
  return { ...table, rows };
}
export function addColumn(table: Table, at = table.columns.length): Table | null {
  if (table.columns.length >= TABLE_COLUMNS) return null;
  const put = <T,>(list: T[], value: T) => { const copy = [...list]; copy.splice(at, 0, value); return copy; };
  return { columns: put(table.columns, ""), rows: table.rows.map(row => put(row, "")) };
}
/** The table without a row or column. Null when it is the last one. */
export function removeRow(table: Table, index: number): Table | null {
  return table.rows.length > 1 ? { ...table, rows: table.rows.filter((_, i) => i !== index) } : null;
}
export function removeColumn(table: Table, index: number): Table | null {
  return table.columns.length > 1 ? { columns: table.columns.filter((_, i) => i !== index), rows: table.rows.map(row => row.filter((_, i) => i !== index)) } : null;
}
export const moveRow = (table: Table, index: number, by: -1 | 1): Table => ({ ...table, rows: moved(table.rows, index, by) });
export const moveColumn = (table: Table, index: number, by: -1 | 1): Table => ({ columns: moved(table.columns, index, by), rows: table.rows.map(row => moved(row, index, by)) });

/** The cells of text copied from a spreadsheet: one line for each row, a tab between cells. */
export function cellsOf(text: string): string[][] {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  return lines.map(line => line.split("\t").map(cell => cell.trim()));
}

/**
 * Text copied from a spreadsheet, pasted at a cell (`row` -1 is the row of column headings): the cells fill the table
 * from there, adding rows and columns as needed, up to the most a table holds. Null when the text is one cell, which
 * is ordinary typing. `cut` says some of the pasted cells did not fit.
 */
export function pasteCells(table: Table, row: number, column: number, text: string): { table: Table; rows: number; columns: number; cut: boolean } | null {
  if (!/[\t\n]/.test(text.replace(/\n+$/, ""))) return null;
  const cells = cellsOf(text);
  const wide = Math.max(...cells.map(line => line.length));
  const columns = Math.min(TABLE_COLUMNS, Math.max(table.columns.length, column + wide));
  const headings = [...table.columns, ...Array(columns - table.columns.length).fill("")];
  let rows = table.rows.map(line => [...line, ...Array(columns - line.length).fill("")]);
  let cut = column + wide > TABLE_COLUMNS;
  cells.forEach((line, i) => {
    const at = row + i;
    if (at >= TABLE_ROWS) { cut = true; return; }
    line.forEach((cell, j) => {
      if (column + j >= columns) return;
      if (at < 0) { headings[column + j] = cell; return; }
      while (rows.length <= at) rows = [...rows, Array(columns).fill("")];
      rows[at][column + j] = cell;
    });
  });
  return { table: { columns: headings, rows }, rows: cells.length, columns: Math.min(wide, columns - column), cut };
}

/** The cell a path names in a table block: its row (-1 for the headings) and column. */
export const cellOf = (path: Path): { row: number; column: number } | undefined =>
  path[0] === "columns" && typeof path[1] === "number" ? { row: -1, column: path[1] }
  : path[0] === "rows" && typeof path[1] === "number" && typeof path[2] === "number" ? { row: path[1], column: path[2] } : undefined;

/**
 * A number as a person types it, with its unit: "45%" is 45 and "%", "$1,200" is 1200 and "$", "38 people" is 38 and
 * "people", "0.5" is 0.5 and no unit. Null when there is no number.
 */
export function readAmount(text: string): { value: number; unit?: string } | null {
  const found = text.trim().match(/^([^\d.\-]*?)\s*(-?[\d,]*\.?\d+)\s*(.*)$/);
  if (!found) return null;
  const value = Number(found[2].replace(/,/g, ""));
  if (!Number.isFinite(value) || value < 0) return null;
  const unit = (found[1] || found[3]).trim();
  return unit ? { value, unit } : { value };
}

/** A value as the chart writes it, with its unit (the same rule as the player's). */
export function amountText(value: number, unit?: string): string {
  const number = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return number;
  return /^[$£€¥]$/.test(unit) ? unit + number : /^[%‰°]/.test(unit) ? number + unit : `${number} ${unit}`;
}
