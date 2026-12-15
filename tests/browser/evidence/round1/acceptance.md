# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:42:14.725Z
Target: https://localhost:18443
Run status: **interrupted**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=timedOut, F=failed, G=interrupted, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 00-entrypoints.spec.mjs > admin: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 1087 |
| 00-entrypoints.spec.mjs > h5: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 510 |
| 00-entrypoints.spec.mjs > screen: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 731 |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | failed | 20904 |
| 20-additional-scenarios.spec.mjs > E: multi-topic person counts once per scope; duplicate XLSX reports line and preserves original | timedOut | 90488 |
| 20-additional-scenarios.spec.mjs > F: non-assignee, screen and self-review attempts cannot expose or change another task | failed | 23307 |
| 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue | interrupted | 12743 |

### 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoContainText[2m([22m[32mexpected[39m[2m)[22m failed

Locator: locator('#dmTitle')
Expected substring: [32m"0 条"[39m
Received string:    [31m"年度有效预警"[39m
Timeout: 10000ms

Call log:
[2m  - Expect "toContainText" locator('#dmTitle') with timeout 10000ms[22m
[2m  - waiting for locator('#dmTitle')[22m
[2m    24 × locator resolved to <span id="dmTitle" class="dm-tt">年度有效预警</span>[22m
[2m       - unexpected value "年度有效预警"[22m

```
### 20-additional-scenarios.spec.mjs > E: multi-topic person counts once per scope; duplicate XLSX reports line and preserves original

```text
[31mTest timeout of 90000ms exceeded.[39m
Error: browserContext.close: Target page, context or browser has been closed
```
### 20-additional-scenarios.spec.mjs > F: non-assignee, screen and self-review attempts cannot expose or change another task

```text
Error: [2mexpect([22m[31mpage[39m[2m).not.[22mtoHaveURL[2m([22m[32mexpected[39m[2m)[22m failed

Expected pattern: not [32m/\/login/[39m
Received string: [31m"https://localhost:18443/admin[7m/login[27m"[39m
Timeout: 10000ms

Call log:
[2m  - Expect "not toHaveURL" with timeout 10000ms[22m
[2m    24 × locator resolved to <html class=" ">…</html>[22m
[2m       - unexpected value "https://localhost:18443/admin/login"[22m

```
### 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue

```text
Error: locator.click: Test ended.
Call log:
[2m  - waiting for locator('.el-form-item').filter({ has: locator('.el-form-item__label').filter({ hasText: /^责任民警$/ }) }).getByRole('combobox')[22m
[2m    - locator resolved to <input readonly value="" type="text" tabindex="0" role="combobox" autocomplete="off" spellcheck="false" id="el-id-7279-68" aria-expanded="false" aria-haspopup="listbox" aria-activedescendant="" aria-autocomplete="none" aria-controls="el-id-7279-62" class="el-select__input is-default"/>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not stable[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not stable[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    15 × waiting for element to be visible, enabled and stable[22m
[2m       - element is visible, enabled and stable[22m
[2m       - scrolling into view if needed[22m
[2m       - done scrolling[22m
[2m       - <span>选择本所的其他在用民警</span> from <div class="el-select__selected-item el-select__placeholder is-transparent">…</div> subtree intercepts pointer events[22m
[2m     - retrying click action[22m
[2m       - waiting 500ms[22m

```
