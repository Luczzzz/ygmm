# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:52:18.932Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| continuation.spec.mjs > Diagnostic UI continuation B–D (not a clean A–D acceptance pass) | failed | 66267 |

### continuation.spec.mjs > Diagnostic UI continuation B–D (not a clean A–D acceptance pass)

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoContainText[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByRole('row').filter({ hasText: '验收mxp6b92x预警清单' }).filter({ has: getByRole('button', { name: '验收mxp6b92x预警清单', exact: true }) })
Expected substring: [32m"100%"[39m
Received string:    [31m"验收mxp6b92x预警清单2000002"[39m
Timeout: 10000ms

Call log:
[2m  - Expect "toContainText" getByRole('row').filter({ hasText: '验收mxp6b92x预警清单' }).filter({ has: getByRole('button', { name: '验收mxp6b92x预警清单', exact: true }) }) with timeout 10000ms[22m
[2m  - waiting for getByRole('row').filter({ hasText: '验收mxp6b92x预警清单' }).filter({ has: getByRole('button', { name: '验收mxp6b92x预警清单', exact: true }) })[22m
[2m    23 × locator resolved to <tr class="el-table__row">…</tr>[22m
[2m       - unexpected value "验收mxp6b92x预警清单2000002"[22m

```
