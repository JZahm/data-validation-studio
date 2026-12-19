import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { suggest, validate, summary, validDate, fields } from "./src/rules";
import { parse, csv, report } from "./src/csv";
import { apply } from "./src/corrections";
const { headers, rows } = parse(readFileSync("sample.csv", "utf8"));
const map = suggest(headers),
  items = validate(rows, map);
test("sample V02–V10 and unique records", () => {
  assert.deepEqual(summary(items), { errors: 8, warnings: 3, affected: 10 });
  assert.equal(
    items.map((x) => x.record + x.rule).join(" "),
    "2V03 3V03 4V02 5V04 6V05 7V08 8V07 9V09 9V10 10V10 11V06",
  );
  assert.deepEqual(validate([rows[11], rows[0]], map), []);
  assert.equal(validate([rows[7], rows[11]], map)[0].rule, "V07");
});
test("V01 mapping", () => {
  assert.throws(() => validate(rows, suggest(headers.slice(1))), /V01/);
  assert.throws(
    () =>
      validate(
        rows,
        map.map(() => 0),
      ),
    /V01/,
  );
  assert.equal(
    validate([rows[7].slice(0, 7)], suggest(fields.slice(0, 7)))[0].rule,
    "V07",
  );
});
test("calendar", () => {
  for (const d of [
    "2024-02-30",
    "1900-02-29",
    "2024-00-10",
    "2024-1-01",
    "2024-04-31",
  ])
    assert.ok(!validDate(d));
  assert.ok(validDate("2000-02-29"));
});
test("string IDs, normalization, edits, originals, extra columns", () => {
  const changed = apply(rows, [{ record: 3, col: 0, value: "0003" }]);
  assert.equal(summary(validate(changed, map)).errors, 6);
  assert.equal(rows[2][0], "0002");
  assert.deepEqual(parse(csv([headers, ...changed])).rows, changed);
  const ids = [" X", "X", "x", " ", ""].map((id) => [id, ...rows[0].slice(1)]);
  const issues = validate(ids, map);
  assert.equal(issues.filter((x) => x.rule === "V03").length, 2);
  assert.equal(issues.filter((x) => x.rule === "V02").length, 2);
  assert.match(
    report(
      validate(
        changed.map((r) => ["", ...r.slice(1)]),
        map,
        rows,
      ),
    ),
    /"0002",""/,
  );
});
test("quoting, malformed files, formula safety", () => {
  assert.deepEqual(parse('a,b\r\n"x,\r\ny","a""b"').rows, [["x,\r\ny", 'a"b']]);
  for (const s of ['a,b\n"x,y', "a,b\nx", "a,b\nx,y,z", 'a,b\nx",y'])
    assert.throws(() => parse(s));
  assert.equal(csv([["=1", "  +2", "0001"]]), '"\'=1","\'  +2","0001"');
});

test("mixed separators outside quotes, binary data and malformed records", () => {
  for (const s of [
    "a,b\nx,y\rz",
    "a,b\nx,y\r\nz,w",
    "a,b\r\nx,y\n",
    "a,b\nx,\0y",
    "a,b\nx,y\n\n",
    "a,a\nx,y",
    "a,\nx,y",
    'a,b\nx,"hi"tail',
  ])
    assert.throws(() => parse(s), JSON.stringify(s));
  for (const sep of ["\n", "\r", "\r\n"])
    assert.deepEqual(
      parse("\ufeffa,b" + sep + 'x,"one\r\ntwo\nthree"' + sep).rows,
      [["x", "one\r\ntwo\nthree"]],
    );
});
test("prevent formula-escaped header collisions", () => {
  assert.throws(() => parse("=x,'=x\ny,z"), /escaping/);
});
test("email plausibility", () => {
  for (const email of [
    "a..b@example.com",
    ".a@example.com",
    "a@-example.com",
    "a@exa,mple.org",
    "a@example.com;",
    "a.@example.org",
  ]) {
    const row = rows[0].slice();
    row[3] = email;
    assert.ok(
      validate([row], map).some((x) => x.rule === "V04"),
      email,
    );
  }
  for (const email of [
    "a+b@example.co.uk",
    "jo.smith@my-team.org",
    "josé@example.org",
  ]) {
    const row = rows[0].slice();
    row[3] = email;
    assert.deepEqual(validate([row], map), []);
  }
});
test("all mandatory blanks, three-way duplicates, same-day and conditional order", () => {
  const blank = validate([headers.map(() => "  ")], map);
  assert.deepEqual(
    blank.filter((x) => x.rule === "V02").map((x) => x.field),
    fields.slice(0, 7),
  );
  const group = ["001", " 001 ", "001", "1"].map((id) => [
    id,
    ...rows[0].slice(1),
  ]);
  assert.deepEqual(
    validate(group, map)
      .filter((x) => x.rule === "V03")
      .map((x) => x.record),
    [1, 2, 3],
  );
  const equal = rows[11].slice();
  equal[7] = equal[4];
  for (const data of [
    [equal, rows[7], rows[6]],
    [rows[6], equal, rows[7]],
    [rows[7], rows[6], equal],
  ]) {
    const f = validate(data, map);
    assert.equal(f.length, 2);
    for (const x of f)
      assert.equal(data[x.record - 1][0], x.rule === "V07" ? "0008" : "0007");
  }
  for (const status of ["Leave", "Active", "Inactive"]) {
    const row = rows[0].slice();
    row[6] = status;
    row[7] = "2025-02-30";
    assert.deepEqual(
      validate([row], map).map((x) => x.rule),
      ["V05"],
    );
  }
});
test("formula prefixes in both exports, exact report schema and extras", () => {
  const symbols = [
    "=",
    "+",
    "-",
    "@",
    "\t",
    "\r",
    "\n",
    "  =",
    "＋",
    "－",
    "＠",
    "＝",
  ];
  for (const s of symbols) {
    const v = s + "123";
    assert.deepEqual(
      parse(
        csv([
          ["a", "b"],
          ["00001", v],
        ]),
      ).rows,
      [["00001", "'" + v]],
    );
    const result = parse(report([{ ...items[0], value: v, original: v }]));
    assert.deepEqual(result.headers, [
      "rule",
      "severity",
      "record",
      "field",
      "original",
      "value",
      "action",
    ]);
    assert.deepEqual(result.rows[0], [
      "V03",
      "Error",
      "2",
      "employee_id",
      "'" + v,
      "'" + v,
      items[0].action,
    ]);
  }
});
test("169 exact CSV round trips including Unicode, empty and quoted cells", () => {
  const chars = [
    "",
    '"',
    "a,b",
    "a\nb",
    "a\rb",
    "a\r\nb",
    'abc"',
    '"def',
    'a""b',
    "  ",
    "é",
    "東京",
    "😀",
  ];
  for (const a of chars)
    for (const b of chars) {
      assert.deepEqual(
        parse(
          csv([
            ["one", "two"],
            [a, b],
          ]),
        ).rows,
        [[a, b]],
      );
    }
});
test("calendar agreement over a full Gregorian cycle (UTC oracle only in tests)", () => {
  for (let year = 1800; year < 2200; year++)
    for (let month = 1; month <= 12; month++) {
      const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
      for (let day = 28; day <= 32; day++) {
        const s = year + "-" + String(month).padStart(2, "0") + "-" + day;
        assert.equal(validDate(s), day <= last, s);
      }
    }
});
