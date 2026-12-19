export const fields = [
  "employee_id",
  "first_name",
  "last_name",
  "email",
  "hire_date",
  "department",
  "employment_status",
  "termination_date",
];
export const statuses = ["Active", "Inactive", "Leave"];
export type Rows = string[][];
export const suggest = (headers: string[]) =>
  fields.map((f) =>
    headers.findIndex((h) => h.trim().toLowerCase().replace(/ /g, "_") === f),
  );
export function mappingErrors(map: number[]) {
  return fields.flatMap((field, i) =>
    (map[i] >= 0 && map.indexOf(map[i]) === map.lastIndexOf(map[i])) ||
    (i === 7 && map[i] === -1)
      ? []
      : ["V01 · Map " + field + " to a distinct column"],
  );
}
export function validDate(value: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return (
    y > 0 &&
    d > 0 &&
    d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
  );
}
export type Finding = {
  rule: string;
  severity: string;
  record: number;
  col: number;
  field: string;
  original: string;
  value: string;
  action: string;
};
// Common unquoted mailbox syntax. This does not check deliverability.
function plausibleEmail(email: string) {
  const [local, domain, ...extra] = email.split("@");
  if (extra.length || !local || !domain || !domain.includes(".")) return false;
  return (
    local
      .split(".")
      .every((part) => /^[\p{L}\p{M}\p{N}!#$%&'*+/=?^_`{|}~-]+$/u.test(part)) &&
    domain
      .split(".")
      .every(
        (part) =>
          /^[\p{L}\p{N}][\p{L}\p{N}\p{M}-]*$/u.test(part) &&
          !part.endsWith("-") &&
          part.length <= 63,
      )
  );
}
export function validate(rows: Rows, map: number[], original = rows) {
  const invalid = mappingErrors(map);
  if (invalid.length) throw Error(invalid.join(", "));
  const out: Finding[] = [];
  const counts = [0, 3].map((i) => {
    const bag = new Map<string, number>();
    for (const row of rows) {
      const key = row[map[i]].trim();
      bag.set(key, (bag.get(key) || 0) + 1);
    }
    return bag;
  });
  rows.forEach((row, r) => {
    const values = map.map((c) => (row[c] ?? "").trim());
    const [id, , , email, hire, , status, end] = values;
    function add(i: number, rule: string, action: string) {
      const col = map[i];
      out.push({
        rule,
        severity: ["V09", "V10"].includes(rule) ? "Warning" : "Error",
        record: r + 1,
        col,
        field: fields[i],
        original: original[r][col] ?? "",
        value: row[col] ?? "",
        action,
      });
    }
    values.forEach((v, i) => {
      if (!v && i < 7) add(i, "V02", "Enter a verified value.");
      if (v && v !== row[map[i]])
        add(i, "V09", "Review and trim outer spaces.");
      if (v && (i === 4 || i === 7) && !validDate(v))
        add(i, "V05", "Enter a real date in YYYY-MM-DD format.");
    });
    if (id && counts[0].get(id)! > 1)
      add(0, "V03", "Duplicate ID. Check all matches and verify the ID.");
    if (email && !plausibleEmail(email))
      add(3, "V04", "Check the address and enter a valid email.");
    if (email && counts[1].get(email)! > 1)
      add(3, "V10", "Shared email. Confirm all matches.");
    if (status && !statuses.includes(status))
      add(6, "V06", "Choose Active, Inactive or Leave.");
    if (status === "Inactive" && !end)
      add(7, "V07", "Enter the verified termination date.");
    if (validDate(end) && validDate(hire) && end < hire)
      add(7, "V08", "Check both dates. Termination precedes hire.");
  });
  return out;
}
export function summary(items: Finding[]) {
  const errors = items.filter((x) => x.severity === "Error").length;
  return {
    affected: new Set(items.map((x) => x.record)).size,
    errors,
    warnings: items.length - errors,
  };
}
