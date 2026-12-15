# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:46:37.217Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=failed, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | failed | 34254 |

### 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoBeVisible[2m([22m[2m)[22m failed

Locator: getByText('待分配', { exact: true })
Expected: visible
Error: strict mode violation: getByText('待分配', { exact: true }) resolved to 3 elements:
    1) <div class="cell">…</div> aka getByLabel('查看清单及派出所进度').getByText('待分配')
    2) <span class="el-tag__content">待分配</span> aka getByText('待分配').nth(1)
    3) <span class="el-tag__content">待分配</span> aka getByText('待分配').nth(3)

Call log:
[2m  - Expect "toBeVisible" getByText('待分配', { exact: true }) with timeout 10000ms[22m
[2m  - waiting for getByText('待分配', { exact: true })[22m

```
