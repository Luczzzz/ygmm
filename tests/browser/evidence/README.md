# Actual local browser evidence

Target: `https://localhost:18443`, real Nginx → RuoYi Java/MySQL/Redis + Vue3 admin + Vant H5 + Leaflet/ECharts screen. No cloud, static business-response mocks, database assertions or automatic retries.

## Executed status (split runs; not a single green full-suite claim)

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
| Password lifecycle | passed: change password, reject old password, accept new password, logout | `system-run3/acceptance.json` |
| System CRUD | still under test; department/role/dictionary CRUD and user create/edit exercised, test not yet passed | `system-run1`…`system-run3` |
| Optional department + embedded permissions/audit | not yet passed; null-department account triggered real backend HTTP 500 before grants changed; product fix pending | `system-run2` / `system-run3` |

`core-run1` was stopped after G failed because its test reloaded the wrong own task instead of navigating to the transferred task. That test was corrected to use the real authorized browser detail URL; `gh-run1` then executed G successfully. `gh-run1` H stopped on a test-side asynchronous query-render race (four old rows); corrected count-wait allowed `h-pagination` to execute H successfully. These original failed statuses are retained, not rewritten as passes.

Earlier rounds (`initial-red`, `round1`…`round5`, `diagnostic-bc`, `diagnostic-d`) document deployment startup and test-interface integration. Diagnostic continuations were explicitly not clean A–D acceptance passes. The later fresh-baseline `core-run1` is the actual A–D evidence.

Each directory preserves JSON and Markdown from the run, plus standard Playwright JSON for later core/supplement runs. Binary screenshots/traces/HTML remain local, ignored by git, in the acceptance worktree's artifacts or archived `/tmp/ygmm-acceptance-*-artifacts` directories. JSON attachment paths point to the original local artifact locations; use the archived corresponding run after another execution replaces `artifacts/results`.
