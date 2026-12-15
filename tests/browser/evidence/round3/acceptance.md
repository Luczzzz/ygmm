# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:45:36.605Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=failed, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | failed | 20255 |

### 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoBeHidden[2m([22m[2m)[22m failed

Locator:  getByRole('dialog', { name: '新增档案', exact: true })
Expected: hidden
Received: visible
Timeout:  10000ms

Call log:
[2m  - Expect "toBeHidden" getByRole('dialog', { name: '新增档案', exact: true }) with timeout 10000ms[22m
[2m  - waiting for getByRole('dialog', { name: '新增档案', exact: true })[22m
[2m    23 × locator resolved to <div role="dialog" aria-modal="true" aria-label="新增档案" class="el-overlay-dialog" aria-describedby="el-id-2780-35">…</div>[22m
[2m       - unexpected value "visible"[22m

```
