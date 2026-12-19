import Papa from "papaparse";
import type { Rows, Finding } from "./rules";
export const limit = 5_000_000;
const formula = /^(?:[\t\r\n]|\s*[=+@\-＝＋－＠])/;
export function parse(raw: string) {
  const input = raw.replace(/^\uFEFF/, "");
  if (input.includes("\0"))
    throw Error("CSV contains NUL bytes. Save as UTF-8 text.");
  // Scan field boundaries before parsing. Quoted newlines are data.
  const field = /(?:"(?:[^"]|"")*"|[^",\r\n]*)(,|\r\n|\n|\r|$)/y;
  let newline: "\r" | "\n" | "\r\n" | undefined;
  while (field.lastIndex < input.length) {
    const match = field.exec(input);
    if (!match)
      throw Error("Malformed CSV. Check quoted fields and doubled quotes.");
    const sep = match[1];
    if (!sep) break;
    if (sep === ",") continue;
    if (newline && newline !== sep)
      throw Error(
        "Mixed CSV line endings. Save with consistent record separators.",
      );
    newline = sep as typeof newline;
  }
  const text =
    newline && input.endsWith(newline)
      ? input.slice(0, -newline.length)
      : input;
  const result = Papa.parse<string[]>(text, {
    delimiter: ",",
    newline,
    dynamicTyping: false,
  });
  if (result.errors.length)
    throw Error("CSV error: " + result.errors[0].message);
  const [headers, ...rows] = result.data;
  if (!headers || headers.length < 2 || !rows.length)
    throw Error("Include comma-separated headers and at least one employee.");
  if (
    headers.some((h) => !h.trim()) ||
    new Set(headers).size !== headers.length
  )
    throw Error("Headers must be unique and nonblank.");
  const exported = headers.map((h) => (formula.test(h) ? "'" + h : h));
  if (new Set(exported).size !== headers.length)
    throw Error(
      "Two headers would match after formula escaping. Rename one before import.",
    );
  const bad = rows.findIndex((r) => r.length !== headers.length);
  if (bad >= 0)
    throw Error(
      "Record " +
        (bad + 1) +
        " has the wrong column count. Check commas and line endings.",
    );
  return { headers, rows };
}
export function csv(rows: Rows) {
  return Papa.unparse(rows, {
    quotes: true,
    escapeFormulae: formula,
  });
}
export function report(items: Finding[]) {
  const keys = [
    "rule",
    "severity",
    "record",
    "field",
    "original",
    "value",
    "action",
  ] as const;
  return csv([[...keys], ...items.map((x) => keys.map((k) => String(x[k])))]);
}
export function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
