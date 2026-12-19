# Data Validation Studio

[Launch the public demo](https://booliacc.github.io/data-validation-studio/) · [Case study](CASE-STUDY.md) · [Deployment checks](DEPLOYMENT.md) · [Acceptance matrix](QA-REPORT.md)

**An independent portfolio project by Julia Zahm. Use fictional data only.** No employer or customer records belong here. The sample is synthetic and this project represents no vendor or employer.

An implementation specialist needs to decide whether an onboarding file is ready to import. The studio turns inconsistent CSV data into a review queue. It shows which records need attention, lets the reviewer approve corrections and measures the effect before export.

## Try it in two minutes
1. Choose **Load sample**, confirm the eight field mappings and **Run validation**.
2. Filter by employee ID. Two employees share one ID. Correct record 3 to 0003 and revalidate. Two errors disappear because both records were flagged.
3. Preview the proposed trim for Ari. Approve it and revalidate. Follow the answer key below to reach zero findings, then download and reimport the corrected CSV.

## Architecture
|Module|Responsibility|
|---|---|
|[React workspace](src/main.tsx)|Mapping, filtering, pagination and session state. Disables export after edits until revalidation.|
|[CSV boundary](src/csv.ts)|Checks UTF-8 CSV structure, delegates quoting to Papa Parse and builds local downloads.|
|[Validation](src/rules.ts)|Pure TypeScript rules. Counts identifiers before assigning findings so every duplicate is visible. Counts distinct affected records separately.|
|[Corrections](src/corrections.ts)|Copies changed rows and retains original values for review.|
|[Build](portable.mjs)|Vite produces the static site. The packaging step restricts production connections and builds an offline HTML copy.|

No API, accounts, database or runtime AI. Julia defined the product, workflow, rules and acceptance criteria. Codex assisted with implementation, test automation and documentation.

## Validation rules
|Rule|Severity|Condition|
|---|---|---|
|V01|Blocking|Missing or conflicting required mapping|
|V02|Error|Required value blank after trimming|
|V03|Error|Repeated nonblank employee ID|
|V04|Error|Implausible email syntax|
|V05|Error|Invalid calendar date or non-ISO format|
|V06|Error|Status outside Active, Inactive and Leave|
|V07|Error|Inactive employee missing a termination date|
|V08|Error|Termination precedes hire|
|V09|Warning|Outer whitespace on a nonblank mapped value|
|V10|Warning|Repeated nonblank email|

Warnings require review. Errors prevent Ready and require confirmation for a draft export. Ready only describes mapped checks. A target system may impose additional requirements.

## Demo answer key
12 data records, 10 affected, 8 errors and 3 warnings. Record 1 is the first employee. Records 1 and 12 are clean. For the fictional exercise only, use these corrections as verified inputs.

|Record|Rule|Review|
|---|---|---|
|2 and 3|V03|Keep 2, change 3 to 0003|
|4|V02|First name Jo|
|5|V04|noor@example.com|
|6|V05|2025-02-28|
|7|V08|Termination 2025-12-20|
|8|V07|Termination 2025-12-31|
|9|V09|Approve trim|
|9 and 10|V10|Review shared mailbox. For a zero-warning demo use kit@example.com for 10|
|11|V06|Active|

## Run and verify
Open Studio.html directly in Chrome after building, or use the development server. Tested with Node 26 and installed Google Chrome.

```sh
git clone https://github.com/BooliaCC/data-validation-studio.git
cd data-validation-studio
npm ci
npx playwright install firefox webkit
npm test
npm run build
npm run demo
npm run dev
```

The build regenerates dist/ and the self-contained Studio.html. The browser tests serve built assets through Playwright route interception and open the offline file directly. They require Chrome. The icon library's client directive warnings are harmless in this browser-only build.

## Contract
- Use UTF-8 comma-delimited CSV up to 5,000,000 bytes with unique nonblank headers, consistent line endings, uniform column counts and no blank records. Quote embedded commas, line breaks and quotes. Double embedded quotes.
- Review the eight fields shown in sample.csv before notes. The first seven are mandatory. Map termination_date if present. Inactive employees require it. If omitted, V07 offers a new empty column. Suggested mappings normalize header capitalization and spaces. Mapping affects validation only.
- Values remain strings. Rules compare trimmed values, case sensitively, including IDs and emails. Whitespace-only mandatory cells count as missing. Nonblank padded mapped values get a trim warning. Confirm allowed statuses and real YYYY-MM-DD dates. Email checks assess syntax only.
- Export uses original column names and order, including extras, with any explicitly added column appended. UTF-8, CRLF between rows, all cells quoted. Data and finding exports prefix an apostrophe to formula-like cells starting with = + - @ or full-width equivalents even after whitespace, and initial tabs or line breaks. This intentionally changes those exported values. Review before loading. Spreadsheet apps can infer numbers despite quoting. Import ID columns explicitly as text.
- Report contains current findings with record number, source value and last validated value. A clean report has headers only. Download the initial report before editing for a separate baseline. Reset and reload discard all in-memory work. No persistence, analytics, remote fonts or upload endpoints. Protect downloaded copies separately.

## Verification and known limitations
12 unit groups and 8 local browser runs passed. The live GitHub Pages URL passed the complete automated workflow in Chrome, Firefox and WebKit. Safari passed a manual sample-through-revalidation check. See [deployment evidence](DEPLOYMENT.md) for exact scope and the [original acceptance review](QA-REPORT.md) for regression cases.

No screen-reader certification, deliverability check or destination-system guarantee. Work is in memory and reload discards it. Dense input can slow the main thread. Mixed line endings outside quotes, NUL characters and headers that collide after formula escaping are rejected.

## Static hosting
Build with npm run build. Serve only dist/ over HTTPS, retaining the assets directory. The app supports subdirectories through relative asset paths. The standalone Studio.html works locally after building. See [deployment notes](DEPLOYMENT.md) for hosting and repeat verification.


[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) hosts the public release. The [workflow](.github/workflows/pages.yml) tests and builds main before publishing dist/. For a fork, select GitHub Actions in Settings → Pages. Repeat the live check with the command below, substituting your own public URL if applicable.

```sh
STUDIO_URL=https://booliacc.github.io/data-validation-studio/ npm run demo -- --grep "demo from import"
```
