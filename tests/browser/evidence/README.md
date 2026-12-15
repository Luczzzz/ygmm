# Actual local browser evidence

Target: `https://localhost:18443`, real Nginx → RuoYi Java/MySQL/Redis + Vue3 admin + Vant H5 + Leaflet/ECharts screen. No cloud, static business-response mocks, database assertions or automatic retries.

## Final consolidated run — 15/15 passed

The complete suite was run once from a newly initialized fictional MySQL volume against the actual deployed HTTPS stack. Source baseline: integration commit `db74e39`; business backend includes `d87282d`, admin error handling includes `58e28b1`.

```sh
scripts/demo-reset.sh --confirm-fictional-data
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/luc078500/.local/bin/chromium npm run acceptance
```

Result: **15 passed in 5.5 minutes**, **0 skipped, 0 unexpected failures, 0 flaky tests**, one worker and zero retries. A–D executed sequentially in one test from zero warnings/tasks/visits. All subsequent scenarios ran in the same suite against the same real backend. Permission fixtures restored original grants in `finally`.

- [Final scenario results](final/acceptance.md)
- [Machine-readable scenario results](final/acceptance.json)
- [Standard Playwright report](final/playwright.json)
- [Complete command output](final/run.log.txt)

The local self-signed HTTPS certificate is for isolated demonstration, not production trust. No cloud deployment was performed. Earlier failed runs remain below as historical red→green evidence.

## Earlier split-run status

| Scope | Actual result | Source |
| --- | --- | --- |
| HTTPS entry identities + refresh | 3 passed | `core-run1/acceptance.json` |
| A → B → C → D, fresh zero-warning/task/visit baseline | passed, all named steps | `core-run1/acceptance.json` |
| E duplicate XLSX/multi-topic deduplication | passed | `core-run1/acceptance.json` |
| F assignee/screen/sysadmin/self-review UI boundaries | passed | `core-run1/acceptance.json` |
| G real deadline, reassignment and late/on-time feedback | passed | `gh-run1/acceptance.json` |
| H prior-year backlog, duplicate/invalid exclusion | passed | `h-pagination/acceptance.json` |
| H5 older list after 200 newer tasks | passed | `h-pagination/acceptance.json` |
| Screen 24h/60m/offline/missing-integration/recovery/logout | passed | `supplement-run1/acceptance.json` |
| Notes preservation + explicit clear, duplicate create/update reason | passed after real Axios-error product fix | `admin-run1/acceptance.json` |
| Password lifecycle | passed: change password, reject old password, accept new password, logout | `system-final/acceptance.json` |
| System CRUD | passed: real UI department/role create/delete, dictionary/user create/edit/delete, newly assigned user login and restricted scope | `system-final/acceptance.json` |
| Optional department | passed after real null-pointer product fix; user remains present while county business is exercised, deleted only afterwards | `system-final/acceptance.json` |
| Embedded permissions/audit | passed: person-only/alert-only nested data hidden, authorized masked audit UI; original county grants restored in finally | `system-final/acceptance.json` |

`core-run1` was stopped after G failed because its test reloaded the wrong own task instead of navigating to the transferred task. That test was corrected to use the real authorized browser detail URL; `gh-run1` then executed G successfully. `gh-run1` H stopped on a test-side asynchronous query-render race (four old rows); corrected count-wait allowed `h-pagination` to execute H successfully. These original failed statuses are retained, not rewritten as passes.

All 15 defined tests first executed successfully across the split runs above; the final consolidated run subsequently verified them together after a fresh reset. The earlier product business version was `46754f9` for clean A–F, with request-error frontend fix `58e28b1` for notes/duplicates and null-department backend fix `d87282d` for the final four. No database reset occurred between those split reruns after their initial fresh A–D baseline.

Earlier rounds (`initial-red`, `round1`…`round5`, `diagnostic-bc`, `diagnostic-d`) document deployment startup and test-interface integration. Diagnostic continuations were explicitly not clean A–D acceptance passes. The later fresh-baseline `core-run1` is the actual A–D evidence.

Each directory preserves JSON and Markdown from the run, plus standard Playwright JSON for later core/supplement runs. Binary screenshots/traces/HTML remain local, ignored by git, in the acceptance worktree's artifacts or archived `/tmp/ygmm-acceptance-*-artifacts` directories. JSON attachment paths point to the original local artifact locations; use the archived corresponding run after another execution replaces `artifacts/results`.
