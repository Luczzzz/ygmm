# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:02:23.723Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 30-screen-resilience.spec.mjs > Screen: 24h map/feed and rolling 60m differ; missing integration and offline refresh do not become zero | passed | 32587 |
| 40-review-regressions.spec.mjs > Profile protection: masked notes survive unrelated edits, explicit clear removes them, manual duplicates never overwrite | failed | 18266 |

### 40-review-regressions.spec.mjs > Profile protection: masked notes survive unrelated edits, explicit clear removes them, manual duplicates never overwrite

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoContainText[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByRole('dialog', { name: '编辑档案', exact: true }).getByRole('alert')
Expected pattern: [32m/疑似重复档案.*原档案未覆盖/[39m
Received string:  [31m"Request failed with status code 409"[39m
Timeout: 10000ms

Call log:
[2m  - Expect "toContainText" getByRole('dialog', { name: '编辑档案', exact: true }).getByRole('alert') with timeout 10000ms[22m
[2m  - waiting for getByRole('dialog', { name: '编辑档案', exact: true }).getByRole('alert')[22m
[2m    24 × locator resolved to <div role="alert" class="el-alert el-alert--error is-light">…</div>[22m
[2m       - unexpected value "Request failed with status code 409"[22m

```
