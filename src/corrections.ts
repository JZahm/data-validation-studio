import type { Rows, Finding } from "./rules";
export function apply(
  rows: Rows,
  changes: Pick<Finding, "record" | "col" | "value">[],
) {
  const copy = rows.slice();
  for (const { record, col, value } of changes) {
    if (copy[record - 1] === rows[record - 1])
      copy[record - 1] = rows[record - 1].slice();
    copy[record - 1][col] = value;
  }
  return copy;
}
