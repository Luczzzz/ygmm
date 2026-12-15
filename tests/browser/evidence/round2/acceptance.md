# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:44:34.399Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=failed, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | failed | 29644 |

### 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review

```text
TimeoutError: locator.check: Timeout 15000ms exceeded.
Call log:
[2m  - waiting for getByRole('dialog', { name: '新增档案', exact: true }).getByRole('checkbox', { name: '防性侵', exact: true })[22m
[2m    - locator resolved to <input value="防性侵" type="checkbox" class="el-checkbox__original"/>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not visible[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not visible[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    28 × waiting for element to be visible, enabled and stable[22m
[2m       - element is not visible[22m
[2m     - retrying click action[22m
[2m       - waiting 500ms[22m

```
