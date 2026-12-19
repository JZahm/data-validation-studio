# Data Validation Studio | Original MVP review

This is a historical test snapshot. See [public deployment checks](DEPLOYMENT.md) for subsequent Firefox, Safari, WebKit and live hosting results.
18 December 2026 · PRD v1.0 §10 · baseline 6165cc4 · macOS, Node 26.15, headless Google Chrome via Playwright

**Go for an offline, fictional-data portfolio demonstration in Chrome.** All 13 acceptance criteria passed in the scope below. No observed blocking failures remain in that scope. Public deployment and live employee processing are outside this sign-off. This was an automated engineering review with synthetic inputs. Independent user acceptance is pending.

## Test evidence
Run npm ci, npm test, npm run build, npm run demo and npm audit from the project directory with Chrome installed. Rebuild before running browser tests to avoid stale assets. The final run passed 12 Node test groups and six Chrome scenarios with no skips. TypeScript and Vite built successfully. Vite warned about icon library client directives. The tested application is entirely client-side. npm audit reported zero known dependency vulnerabilities at review time.

The tested Studio.html SHA-256 was
`6e600bcca1e5314c8c43cd75d32261e8d43aeb2f1ab5599fffe1368e1ca0e732`.

Evidence references follow declaration order in [tests.ts](tests.ts) (U1–U12), [demo.spec.ts](demo.spec.ts) (D1–D2), and [acceptance.spec.ts](acceptance.spec.ts) (A1–A4). D1 serves built assets through Playwright route interception. D2 and A1–A4 open the standalone file. Pass means the stated behavior was exercised with these fixtures.

## Acceptance matrix
|PRD order and criterion|Final status|Observed evidence|
|---|---|---|
|1 · Predictable sample|Pass|U1, D1 verified the record/rule sequence and 12 records, 10 affected, 8 errors, 3 warnings. A3 downloaded 11 findings even with a filter returning no matches.|
|2 · Clean input returns Ready|Pass|A4 loaded a valid employee and asserted Ready. D1 reimported the corrected 12-row file with zero affected, errors and warnings. Warnings alone showed Ready with a review prompt.|
|3 · Missing headers block validation|Pass|U2, D1, A1 blocked missing and duplicate mappings. Staff code required explicit keyboard mapping before validation became available.|
|4 · Valid calendar dates without timezone conversion|Pass|U3, U9, U12 rejected February 30, malformed dates and impossible month ends. 24,000 comparisons spanning 1800–2199 agreed with a UTC test oracle for days 28–32. Production checks integer components and compares ISO strings.|
|5 · Preserve leading zeros|Pass|U4, D1, A1 verified 0001 unchanged and edited 0003 in downloaded CSV. Spreadsheet type inference is separate.|
|6 · Flag every duplicate|Pass|U1, U4, U9 flagged both sample records and all three padded matches. Blank IDs were excluded and case distinctions preserved.|
|7 · CSV fidelity and visible malformed-input errors|Pass after fix|U5–U7, U11, A2, D1 tested embedded commas, escaped quotes, multiline text, BOM, CR/LF/CRLF, Unicode, empty cells, 169 paired round trips, malformed quotes and widths. Invalid uploads showed errors and a later valid upload worked.|
|8 · Conditional dates independent of order|Pass|U9 moved missing, equal and earlier dates through three orders, checking identities. Malformed end dates failed under each status. D2 added a missing column and verified a corrected inactive record.|
|9 · Approval before safe fixes, no invented data|Pass|A3 escaped the trim dialog and observed unchanged spaces. D1 approved the change and verified Ari on export. Manual ID, name, email, status and date edits resolved outstanding errors. All 12 records remained. U4 checked source immutability.|
|10 · Revalidate and compare consistent counts|Pass|A3 verified 10/8/3 initial affected/errors/warnings stayed visible when results changed to 8/6/3. D1 reached 0/0/0. A1 and D1 checked stale export controls.|
|11 · Preserve extras, formula safeguards, draft labels|Pass after fix|U4, U7, U10, A1, A3, D1 checked source headers and notes, protective apostrophes in both exports, report schema, canceled draft, confirmed DRAFT filenames and separate clean downloads.|
|12 · Local-only processing|Pass in tested workflows|A1 observed zero page requests from import through export and empty localStorage, sessionStorage and IndexedDB listings. D1 monitored requests during built-app upload and validation. A4 verified reload. See scope below.|
|13 · Keyboard workflow and cues independent of color|Pass in Chrome|A1 used Tab, Enter, select typeahead and keyboard editing through actual download and reset. Playwright supplied the file after keyboard invocation of the picker. Assertions checked V01, Error V04, Not ready and Ready. A3 verified text flags. OS picker navigation itself was not tested.|

## Defects and disposition
|ID / impact|Initial behavior|Correction and verification|
|---|---|---|
|01 High · CSV integrity|Mixed record separators silently folded a carriage return into a field or merged a record fragment. NUL bytes were accepted.|Scan field boundaries, reject mixed separators outside quotes and NUL, and pass the detected delimiter for newlines to Papa Parse. U6 and U11 passed.|
|02 High · reimport|Headers =x and '=x became identical after protective escaping. Reimport rejected the exported file.|Detect collisions before review, explain the rename needed, and preserve the source. U7 and U10 passed.|
|03 Medium · V04|Consecutive or edge dots and malformed domain labels could receive Ready.|Check local segments and domain labels. U8 covered six invalid and three valid examples including plus addressing and Unicode.|
|04 Low · copy|One employee displayed as “1 records”.|Use singular for one employee. A4 passed.|

U6–U8 failed against the original implementation and passed after correction. Additional hardening disabled editor spellcheck and autocomplete hints and set connect-src to none in both production builds. The V10 recommendation now applies to groups of any size. Two intermediate keyboard runs exposed automation assumptions about macOS arrow and End keys. Typeahead and select-all replaced those shortcuts. The final test asserts the exact export rather than relying on Ready alone.

## Additional checks and residual risk
- **Rules.** U1 covers V02–V10 individually by record. U2 tests V01. U9 covers all seven required blanks. D1 and A3 cover manual fixes, severity, combined field/search filters and empty results. U10 checks 12 formula prefixes. A2 accepted 5,000,000 bytes and rejected 5,000,001, invalid UTF-8 and a .txt extension. It navigated 27 findings across two pages. A4 exercised drag and drop and Guide.
- **Confidentiality.** React rendered the tested HTML-like string as text without creating an image. The app retains original and edited rows in memory during the session. Reset and reload returned to import. Production settings restrict connections and form submission. No external AI, analytics or upload endpoint was found in the application code. Network observation covers page requests in the exercised flows only. Browser extensions, OS services, memory erasure, hosting infrastructure and downloaded files are outside that check. Use fictional files for demos. Treat exports and reports containing original values as sensitive.
- **Export tradeoffs.** Formula-like cells, including negative-looking strings, intentionally change with an apostrophe. Extra fields are otherwise retained. Test results describe the CSV bytes and parsed values. Excel, Numbers, Sheets, downstream importers and subsequent spreadsheet re-saves were not tested. Import identifiers as text. The clean findings file represents the latest run only. Save a baseline report separately.
- **Business boundaries.** Email checks cover common unquoted syntax and use case-sensitive trimmed comparisons. Deliverability, unusual quoted mailboxes and real employee identity are unverified. Date equality is allowed. Outer padding on nonblank mapped values yields warnings. Readiness depends on the confirmed mapping. The tool cannot verify that a user chose the correct source column.
- **Performance.** The 5 MB passing fixture had 27 rows with one large extra field. Dense files, extreme column counts, low-memory hardware and sustained editing were not benchmarked. Parsing and validation use the main thread. A byte limit alone cannot guarantee responsiveness.
- **Accessibility and deployment.** D1 ran axe WCAG 2.0/2.1 A and AA tagged checks on the three main screens and checked page width at 390 CSS pixels. Screen readers, full WCAG conformance, physical mobile devices, other browsers and native OS dialogs remain untested. No live deployment or portfolio link was verified. Before public launch, smoke-test the deployed URL and headers, run the sample on Safari and Firefox, and complete a keyboard and screen-reader walkthrough with an independent reviewer.
