# How can an implementation team decide whether a CSV is ready?

A migration specialist receives a file that looks complete. Two people share an employee ID, a hire date falls on a nonexistent leap day, and a shared mailbox appears twice. Deleting apparent duplicates could lose a real employee. Blocking every shared mailbox could delay a valid import.

## Product decision
The studio separates identity conflicts that block readiness from warnings that deserve human review. It recommends a next action for each finding. Only outer whitespace has a bulk correction, and the reviewer sees the proposed changes first. A draft export lets someone take unresolved work back to a data owner.

## Two-minute interview walkthrough
1. Load the sample and unmap employee_id. Show why validation is disabled. Restore it and run. Explain the distinction between 11 findings and 10 affected people. Record 9 has two findings.
2. Filter to employee_id. Explain that a single pass storing only previously seen IDs could miss the first person. The engine counts IDs first, then checks every record against those counts. This takes two linear passes. Change record 3 to 0003 using the fictional answer key. Revalidate and point out the drop from eight errors to six.
3. Preview the spaces around Ari. Approve and revalidate. Show how the original remains available in the source file. Use the README for the remaining corrections. Stop with the shared mailbox warning to discuss why a human should confirm ownership.
4. Export and reimport. Point out the leading zeros and the extra notes column. Explain that Ready means the mapped rules passed. It cannot guarantee a target platform will accept a file or that an employee exists.

## Engineering choices
- React manages the current review session. TypeScript defines the finding structure. Vite packages everything for static hosting. The offline copy embeds the script and styles and blocks network connections.
- src/csv.ts checks structure and delegates CSV parsing and serialization to Papa Parse. A simple split on commas would corrupt the sample's quoted notes.
- src/rules.ts operates on arrays plus column indexes. Input order can change independently of the rules. Comparing validated fixed-width ISO dates as strings avoids timezone shifts. A set of record numbers prevents overcounting affected people.
- src/corrections.ts copies changed rows. src/main.tsx keeps original and working data separate and blocks downloads while results are stale. Counts compare the first run with the latest run on the same records.
- Browser memory limits exposure and simplifies deployment. Reloading loses edits. The 5 MB cap and 25-row pages limit workload, though processing still runs on the main thread. Benchmark large files before raising the cap.

## Evidence and limits
Twelve unit-test groups exercise V01–V10, malformed input, calendar boundaries, duplicate normalization, corrections and CSV export. Six Chrome tests cover the sample through clean reimport, draft and clean downloads, missing conditional columns, keyboard activation, 390px page width, automated axe checks on the three main screens and request observation during file import. No requests were observed during the tested upload and validation flow. These checks do not establish full accessibility, cross-browser compatibility or production security. A next evaluation would involve keyboard-only and screen-reader walkthroughs with implementation specialists.

Julia Zahm supplied the product requirements, workflow, rules and acceptance criteria. Codex generated the implementation, synthetic fixture, tests and documentation and ran the automated checks. This independent demonstration uses fictional data. No employer system, customer results, adoption or time savings are claimed.
