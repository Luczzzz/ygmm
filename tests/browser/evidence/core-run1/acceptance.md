# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:00:45.948Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=passed, B=passed, C=passed, D=passed, E=passed, F=passed, G=failed, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 00-entrypoints.spec.mjs > admin: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 1034 |
| 00-entrypoints.spec.mjs > h5: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 486 |
| 00-entrypoints.spec.mjs > screen: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 621 |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | passed | 134981 |
| 20-additional-scenarios.spec.mjs > E: multi-topic person counts once per scope; duplicate XLSX reports line and preserves original | passed | 13521 |
| 20-additional-scenarios.spec.mjs > F: non-assignee, screen and self-review attempts cannot expose or change another task | passed | 14078 |
| 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue | failed | 18627 |

### 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoBeVisible[2m([22m[2m)[22m failed

Locator: getByRole('heading', { name: '任务暂不可查看', exact: true })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
[2m  - Expect "toBeVisible" getByRole('heading', { name: '任务暂不可查看', exact: true }) with timeout 10000ms[22m
[2m  - waiting for getByRole('heading', { name: '任务暂不可查看', exact: true })[22m

```
