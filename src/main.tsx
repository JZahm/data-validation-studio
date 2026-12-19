import { useRef, useState, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  BookOpen,
  ShieldCheck,
  Upload,
  Table2,
  ArrowRight,
  Check,
  RotateCcw,
  Download,
  FileSpreadsheet,
  ArrowUp,
  LockKeyhole,
} from "lucide-react";
import sample from "../sample.csv?raw";
import {
  validate,
  summary,
  fields,
  statuses,
  suggest,
  mappingErrors,
  type Rows,
  type Finding,
} from "./rules";
import { limit, parse, csv, report, download } from "./csv";
import { apply } from "./corrections";
import "./style.css";

function Modal({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <h2>{title}</h2>
      {children}
      <button onClick={close}>Close</button>
    </dialog>
  );
}
const label = (s: string) => s.replaceAll("_", " ");
function App() {
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{
    name: string;
    raw: string;
    rows: Rows;
    headers: string[];
  }>();
  const [map, setMap] = useState<number[]>([]);
  const [rows, setRows] = useState<Rows>([]);
  const [issues, setIssues] = useState<Finding[]>([]);
  const [baseline, setBaseline] = useState<ReturnType<typeof summary>>();
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState("");
  const [drag, setDrag] = useState(false);
  const [severity, setSeverity] = useState(""),
    [field, setField] = useState(""),
    [query, setQuery] = useState("");
  const [page, setPage] = useState(0),
    [grid, setGrid] = useState(false);
  const [busy, setBusy] = useState(false);
  const step = !file ? 0 : !baseline ? 1 : 2;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step) title.current?.focus();
  }, [step]);
  const headers = file?.headers ?? [];
  const invalid = mappingErrors(map);
  const stats = summary(issues);
  const trims = issues.filter((x) => x.rule === "V09");
  const filtered = issues.filter(
    (x) =>
      (!severity || severity === x.severity) &&
      (!field || field === x.field) &&
      Object.values(x).join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  const offset = page * 25;
  function load(raw: string, name: string) {
    const data = parse(raw);
    setFile({ ...data, name, raw });
    setMap(suggest(data.headers));
    setRows(data.rows);
    setError("");
  }
  async function upload(f?: File) {
    if (!f || busy) return;
    setBusy(true);
    try {
      if (!/\.csv$/i.test(f.name) || f.size > limit)
        throw Error("Choose a CSV file up to 5 MB.");
      load(
        new TextDecoder("utf-8", { fatal: true }).decode(await f.arrayBuffer()),
        f.name,
      );
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Could not read this file. Save as UTF-8 CSV."
          : String(e),
      );
    } finally {
      setBusy(false);
    }
  }
  function clearFilters() {
    setPage(0);
    setField("");
    setSeverity("");
    setQuery("");
  }
  function run() {
    const result = validate(rows, map, file!.rows);
    setIssues(result);
    setBaseline(baseline ?? summary(result));
    setDirty(false);
    clearFilters();
    setGrid(false);
  }
  function edit(record: number, col: number, value: string) {
    setRows(apply(rows, [{ record, col, value }]));
    setDirty(true);
  }
  function editor(record: number, col: number) {
    const name = "Record " + record + " " + headers[col];
    const value = rows[record - 1][col];
    const change = (v: string) => edit(record, col, v);
    if (col === map[6])
      return (
        <select
          aria-label={name}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          {!statuses.includes(value) && <option>{value}</option>}
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      );
    return (
      <textarea
        autoComplete="off"
        rows={1}
        aria-label={name}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    );
  }
  function save(isReport: boolean) {
    if (
      stats.errors &&
      !confirm(
        "Blocking errors remain. Download a DRAFT with " +
          stats.errors +
          " errors?",
      )
    )
      return;
    download(
      (stats.errors ? "DRAFT-" : "") +
        (isReport ? "findings" : "employees") +
        ".csv",
      isReport ? report(issues) : csv([headers, ...rows]),
    );
  }
  const count = grid ? rows.length : filtered.length;
  const highlights = new Set(issues.map((x) => x.record + "-" + x.col));
  return (
    <>
      <header>
        <div className="bar">
          <span className="logo">
            <Layers />
          </span>
          Data Validation Studio
          <span className="space" />
          <small>
            <LockKeyhole /> Browser only
          </small>
          <button onClick={() => setModal("Guide")}>
            <BookOpen /> Guide
          </button>
        </div>
      </header>
      <main spellCheck={false} className={step === 2 ? "wide" : ""}>
        <nav aria-label="Progress">
          {["Import", "Map fields", "Review & export"].map((s, i) => (
            <span
              key={s}
              aria-current={i === step ? "step" : undefined}
              className={i <= step ? "active" : ""}
            >
              <b>{i < step ? <Check /> : i + 1}</b>
              {s}
            </span>
          ))}
        </nav>
        <section>
          {file && (
            <div className="line">
              <FileSpreadsheet />
              {file.name} · {rows.length}{" "}
              {rows.length === 1 ? "record" : "records"}
              <span className="space" />
              <button
                onClick={() => {
                  if (confirm("Clear the session and all edits?"))
                    location.reload();
                }}
              >
                <RotateCcw /> Reset
              </button>
            </div>
          )}
          <h1 ref={title} tabIndex={-1}>
            {
              [
                "Import your data",
                "Confirm field mapping",
                "Validation results",
              ][step]
            }
          </h1>
          {!file ? (
            <>
              <p>
                Explore employee onboarding checks with the sample or a
                fictional CSV.
              </p>
              <p className="notice" id="notice">
                <strong>Independent portfolio demo by Julia Zahm.</strong> Use
                fictional data only. Never select real employee, customer or
                confidential files.
              </p>
              <input
                hidden
                type="file"
                accept=".csv"
                ref={picker}
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div
                className={"drop " + (drag ? "hover" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  upload(e.dataTransfer.files[0]);
                }}
              >
                <div className="art" aria-hidden="true">
                  <FileSpreadsheet />
                  <i>
                    <ArrowUp />
                  </i>
                </div>
                <h2>Drop your CSV file here</h2>
                <p>UTF-8 CSV · Up to 5 MB</p>
                <button
                  className="primary"
                  disabled={busy}
                  aria-describedby="notice"
                  onClick={() => picker.current?.click()}
                >
                  <Upload />
                  {busy ? "Reading…" : "Upload CSV"}
                </button>
              </div>
              {error && <p role="alert">{error}</p>}
              <div className="or">or</div>
              <div className="sample line">
                <span className="tile">
                  <Table2 />
                </span>
                <div>
                  <strong>Try a sample dataset</strong>
                  <p>12 fictional employees with built-in data issues</p>
                </div>
                <span className="space" />
                <button
                  disabled={busy}
                  onClick={() => load(sample, "sample.csv")}
                >
                  Load sample
                </button>
              </div>
            </>
          ) : !baseline ? (
            <>
              <p>
                Check the suggested source columns. Each required field needs
                its own column.
              </p>
              <div className="mapping">
                {fields.map((f, i) => (
                  <label key={f}>
                    {label(f)} {i === 7 ? "(conditional)" : "*"}
                    <select
                      value={map[i]}
                      onChange={(e) =>
                        setMap(
                          map.map((n, j) => (i === j ? +e.target.value : n)),
                        )
                      }
                    >
                      <option value={-1}>Unmapped</option>
                      {headers.map((h, j) => (
                        <option key={j} value={j}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {invalid.map((s) => (
                <p role="alert" key={s}>
                  {s}
                </p>
              ))}
              {map[7] < 0 && (
                <p>
                  Inactive employees need a termination date. You can add a
                  column during review.
                </p>
              )}
              <h2>Preview · first {Math.min(5, rows.length)} records</h2>
              <div
                className="scroll"
                role="region"
                aria-label={step === 1 ? "Source preview" : "Review table"}
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      {headers.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                className="primary"
                disabled={!!invalid.length}
                onClick={run}
              >
                Run validation
              </button>
            </>
          ) : (
            <>
              <div role="status">
                <strong className={dirty || stats.errors ? "bad" : "good"}>
                  {dirty
                    ? "Changes pending · Revalidate before export"
                    : stats.errors
                      ? "Not ready · Blocking errors remain"
                      : stats.warnings
                        ? "Ready · Review warnings"
                        : "Ready"}
                </strong>
                <div className="stats">
                  {Object.entries({ records: rows.length, ...stats }).map(
                    ([k, v]) => (
                      <div key={k}>
                        {k === "affected" ? "Affected records" : k}
                        <b>{v}</b>
                        {k !== "records" && (
                          <small>
                            Initial {baseline[k as keyof typeof baseline]}
                          </small>
                        )}
                      </div>
                    ),
                  )}
                </div>
              </div>
              <div className="line">
                <button
                  aria-pressed={!grid}
                  onClick={() => {
                    setGrid(false);
                    clearFilters();
                  }}
                >
                  Findings ({issues.length})
                </button>
                <button
                  aria-pressed={grid}
                  onClick={() => {
                    setGrid(true);
                    clearFilters();
                  }}
                >
                  All records
                </button>
                <span className="space" />
                <button
                  disabled={!trims.length || dirty}
                  onClick={() => setModal("Review trims")}
                >
                  Preview trims ({trims.length})
                </button>
                <button className="primary" onClick={run}>
                  Revalidate
                </button>
              </div>
              {!grid && (
                <div className="line">
                  <select
                    aria-label="Severity"
                    value={severity}
                    onChange={(e) => {
                      setSeverity(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">All severities</option>
                    <option>Error</option>
                    <option>Warning</option>
                  </select>
                  <select
                    aria-label="Field"
                    value={field}
                    onChange={(e) => {
                      setField(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">All fields</option>
                    {fields.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                  <input
                    autoComplete="off"
                    type="search"
                    aria-label="Search findings"
                    placeholder="Search findings…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(0);
                    }}
                  />
                  <button onClick={clearFilters}>Clear</button>
                </div>
              )}
              <p>
                Record 1 is the first data row. Edit values directly. Counts and
                flags reflect the last run.
              </p>
              <div
                className="scroll"
                role="region"
                aria-label={step === 1 ? "Source preview" : "Review table"}
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Record</th>
                      {(grid
                        ? headers
                        : [
                            "Finding",
                            "Field",
                            "Original",
                            "Working value",
                            "Recommended action",
                          ]
                      ).map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {grid
                      ? rows.slice(offset, offset + 25).map((r, i) => (
                          <tr key={i}>
                            <th>{offset + i + 1}</th>
                            {r.map((_, j) => (
                              <td key={j}>
                                {highlights.has(offset + i + 1 + "-" + j) && (
                                  <strong className="bad">⚑ Flagged</strong>
                                )}
                                {editor(offset + i + 1, j)}
                              </td>
                            ))}
                          </tr>
                        ))
                      : filtered.slice(offset, offset + 25).map((x, i) => (
                          <tr key={i}>
                            <th>{x.record}</th>
                            <td>
                              <strong
                                className={
                                  x.severity === "Error" ? "bad" : "warn"
                                }
                              >
                                {x.severity} {x.rule}
                              </strong>
                            </td>
                            <td>{x.field}</td>
                            <td>{JSON.stringify(x.original)}</td>
                            <td className="flag">
                              {x.col < 0 ? (
                                <button
                                  onClick={() => {
                                    let h = "termination_date";
                                    while (headers.includes(h)) h += "_new";
                                    setFile({
                                      ...file,
                                      headers: [...headers, h],
                                    });
                                    setMap([
                                      ...map.slice(0, 7),
                                      headers.length,
                                    ]);
                                    const extended = rows.map((r) => [
                                      ...r,
                                      "",
                                    ]);
                                    setRows(extended);
                                    setIssues(
                                      validate(
                                        extended,
                                        [...map.slice(0, 7), headers.length],
                                        file.rows,
                                      ),
                                    );
                                    setDirty(false);
                                    clearFilters();
                                  }}
                                >
                                  Add date column
                                </button>
                              ) : (
                                editor(x.record, x.col)
                              )}
                            </td>
                            <td>{x.action}</td>
                          </tr>
                        ))}
                  </tbody>
                </table>
                {!count && (
                  <p>
                    {issues.length ? "No matching findings." : "No findings."}
                  </p>
                )}
              </div>
              {count > 25 && (
                <div className="line">
                  <button disabled={!page} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>
                  {page + 1} / {Math.ceil(count / 25)}
                  <button
                    disabled={offset + 25 >= count}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
              <div className="line">
                <button
                  className="primary"
                  disabled={dirty}
                  onClick={() => save(false)}
                >
                  <Download />
                  {stats.errors ? "Draft" : "Corrected"} CSV
                </button>
                <button disabled={dirty} onClick={() => save(true)}>
                  {stats.errors ? "Draft report" : "Validation report"} CSV
                </button>
              </div>
              <p>
                Exports preserve source headers and extra columns. Formula-like
                cells get a leading apostrophe. Import IDs as text in
                spreadsheets to keep leading zeros.
              </p>
            </>
          )}
        </section>
        <footer>
          <ShieldCheck /> Portfolio demo · Fictional data only. Files are
          processed in this tab. Reloading clears the session.
        </footer>
      </main>
      {modal && (
        <Modal title={modal} close={() => setModal("")}>
          {modal === "Guide" ? (
            <>
              <p>
                Upload a UTF-8 CSV with a header row or try the fictional
                sample. Confirm each mapping before validation.
              </p>
              <p>
                Required fields: {fields.slice(0, 7).join(", ")}. Use YYYY-MM-DD
                dates. Active, Leave and Inactive are valid. Inactive requires
                termination_date on or after hire.
              </p>
              <p>
                Errors block readiness. Review warnings for extra spaces and
                shared emails. Verify duplicates against your source. Revalidate
                after edits, then download data and findings separately.
              </p>
              <p>
                Julia Zahm created this independent demonstration with AI
                assistance. All sample records are fictional. No employer or
                vendor is represented. Ready means the mapped checks passed. It
                does not guarantee import acceptance. Use fictional files only.
              </p>
            </>
          ) : (
            <>
              <p>
                Only outer whitespace will change. Quotes show cell boundaries.
              </p>
              <div className="scroll">
                {trims.map((x) => (
                  <p key={x.record + x.field}>
                    {x.record} · {x.field} · {JSON.stringify(x.value)} →{" "}
                    {JSON.stringify(x.value.trim())}
                  </p>
                ))}
              </div>
              <button
                className="primary"
                onClick={() => {
                  setRows(
                    apply(
                      rows,
                      trims.map((x) => ({ ...x, value: x.value.trim() })),
                    ),
                  );
                  setDirty(true);
                  setModal("");
                }}
              >
                Approve {trims.length} trim(s)
              </button>{" "}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
