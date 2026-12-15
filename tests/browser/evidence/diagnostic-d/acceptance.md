# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:54:23.898Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| continuation.spec.mjs > Diagnostic UI continuation B–D (not a clean A–D acceptance pass) | failed | 75196 |

### continuation.spec.mjs > Diagnostic UI continuation B–D (not a clean A–D acceptance pass)

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveText[2m([22m[32mexpected[39m[2m)[22m failed

Locator:  locator('[data-metric="visits"]:visible').first()
Expected: [32m"1"[39m
Received: [31m"0"[39m
Timeout:  40000ms

Call log:
[2m  - Expect "toHaveText" locator('[data-metric="visits"]:visible').first() with timeout 40000ms[22m
[2m  - waiting for locator('[data-metric="visits"]:visible').first()[22m
[2m    17 × locator resolved to <button class="nm" data-metric="visits" title="查看年度审核通过走访明细" aria-disabled="false" data-metric-state="connected" aria-label="年度审核通过走访 0，查看脱敏明细">0</button>[22m
[2m       - unexpected value "0"[22m

```
