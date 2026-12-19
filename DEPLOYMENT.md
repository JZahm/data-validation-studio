# Public deployment review
**18 December 2026 · Independent demonstration · Synthetic data only**

[Open the verified demo](https://julia-zahm-data-validation-studio.balmyrook16384.chatgpt.site/) · [Source](https://github.com/BooliaCC/data-validation-studio)

## Release decision
Approved for sharing as a fictional-data portfolio demonstration. Use **Load sample** and **Run validation**. Expect 12 records, 10 affected, 8 errors and 3 warnings. The demo represents neither a vendor nor an employer. It cannot certify real data for migration.

## Deployment and privacy
The static Sites deployment was published with public URL access. Only index.html and its compiled JavaScript and CSS are served from the build directory. Hosting source revision d9010cadcc04812436011525e66742abec7d6141. The local offline file has SHA-256 01b4f8dd82e994e65a5a1d111b5d5c9d5a378868f85790ae5ee5aaaa5177de1f.

The host receives page and asset requests. The application parses CSV files, stores edits and generates downloads in browser memory. No database, upload endpoint or external AI service participates. The production document sets connect-src to none. No page requests were observed during the live malformed and corrected file import checks. Downloaded files persist outside the tab. Browser extensions and host traffic logs are outside app control.

## Verification
|Environment|Evidence|Result|
|---|---|---|
|Node 26 / TypeScript / Vite|12 unit groups, type check and production packaging|Pass|
|Local build|Six Chrome tests plus Firefox and WebKit end-to-end runs|8 passed|
|Public Sites URL|New Chrome, Playwright Firefox 162.0.1 and WebKit 27.2 sessions, no account required|3 passed|
|Apple Safari 26.5.2 on macOS|Opened public Sites URL, checked notice, loaded sample, confirmed mapping, validated, previewed and approved trim, saw export disabled pending revalidation, warnings fell from 3 to 2|Pass for these steps|

Each live automated run checked the sample, mapping guard, filters, draft confirmation, approved trim, manual edits, revalidation, both downloads, malformed upload and reimport to 12 clean records. The Safari check did not cover downloads or file picker. WebKit is separate engine evidence.

### Accessibility
Automated axe checks used WCAG 2.0, 2.1 and 2.2 A/AA tags available in the suite on import, Guide, mapping, results and trim review. No violations were reported in those runs. At 390 CSS pixels the three main pages fit the viewport. The Chrome keyboard scenario covered upload activation, column selection, error inspection, editing, revalidation, download and reset. A fixture supplied the file to the chooser. Full conformance, screen readers, native chooser navigation, physical phones, spreadsheet interpretation and worst-case file density remain unverified.

### Operations
Rebuild and retest before redeployment. Compare the sample counts and reimport a corrected file on each host. For a rollback, restore the last tested source revision and rebuild the static directory. A GitHub commit does not automatically change the Sites copy. Keep the two releases aligned or retire a redundant host.
