# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:49:13.981Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=failed, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | failed | 67268 |

### 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review

```text
TimeoutError: locator.selectOption: Timeout 15000ms exceeded.
Call log:
[2m  - waiting for getByLabel('办理状态', { exact: true })[22m

```
