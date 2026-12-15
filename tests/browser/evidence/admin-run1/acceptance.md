# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:07:06.338Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 40-review-regressions.spec.mjs > Profile protection: masked notes survive unrelated edits, explicit clear removes them, manual duplicates never overwrite | passed | 12017 |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | failed | 16616 |

### 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages

```text
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
[2m  - waiting for getByRole('dialog', { name: '添加部门', exact: true }).getByRole('combobox', { name: /上级部门/ })[22m
[2m    - locator resolved to <input readonly value="" type="text" tabindex="0" role="combobox" autocomplete="off" spellcheck="false" id="el-id-3544-55" aria-expanded="false" aria-haspopup="listbox" aria-activedescendant="" aria-autocomplete="none" aria-controls="el-id-3544-46" class="el-select__input is-default"/>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not stable[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    - waiting for element to be visible, enabled and stable[22m
[2m    - element is not stable[22m
[2m  2 × retrying click action[22m
[2m      - waiting 100ms[22m
[2m      - waiting for element to be visible, enabled and stable[22m
[2m      - element is visible, enabled and stable[22m
[2m      - scrolling into view if needed[22m
[2m      - done scrolling[22m
[2m      - <div class="el-select__selected-item el-select__placeholder is-transparent">…</div> intercepts pointer events[22m
[2m  27 × retrying click action[22m
[2m       - waiting 500ms[22m
[2m       - waiting for element to be visible, enabled and stable[22m
[2m       - element is visible, enabled and stable[22m
[2m       - scrolling into view if needed[22m
[2m       - done scrolling[22m
[2m       - <div class="el-select__selected-item el-select__placeholder is-transparent">…</div> intercepts pointer events[22m
[2m  - retrying click action[22m
[2m    - waiting 500ms[22m

```
