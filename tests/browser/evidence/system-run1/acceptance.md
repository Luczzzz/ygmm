# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:08:05.508Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | failed | 24894 |

### 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages

```text
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
[2m  - waiting for getByRole('dialog', { name: '添加用户', exact: true }).getByRole('button', { name: '确 定', exact: true })[22m
[2m    - locator resolved to <button type="button" aria-disabled="false" class="el-button el-button--primary el-button--default">…</button>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is visible, enabled and stable[22m
[2m      - scrolling into view if needed[22m
[2m      - done scrolling[22m
[2m      - <li role="option" id="el-id-8314-146" aria-selected="false" class="el-select-dropdown__item">…</li> from <div id="el-popper-container-8314">…</div> subtree intercepts pointer events[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is visible, enabled and stable[22m
[2m      - scrolling into view if needed[22m
[2m      - done scrolling[22m
[2m      - <li role="option" id="el-id-8314-146" aria-selected="false" class="el-select-dropdown__item">…</li> from <div id="el-popper-container-8314">…</div> subtree intercepts pointer events[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    28 × waiting for element to be visible, enabled and stable[22m
[2m       - element is visible, enabled and stable[22m
[2m       - scrolling into view if needed[22m
[2m       - done scrolling[22m
[2m       - <li role="option" id="el-id-8314-146" aria-selected="false" class="el-select-dropdown__item">…</li> from <div id="el-popper-container-8314">…</div> subtree intercepts pointer events[22m
[2m     - retrying click action[22m
[2m       - waiting 500ms[22m

```
