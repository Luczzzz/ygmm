# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:10:27.282Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | failed | 24760 |
| 50-system-administration.spec.mjs > Account lifecycle: disposable officer changes password, old login fails, new login works and logout protects details | passed | 2253 |
| 60-embedded-permissions.spec.mjs > Embedded permissions: person-only and alert-only readers cannot see nested task/alert data; authorized audit is masked | failed | 219 |

### 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages

```text
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
[2m  - waiting for getByText('验收部门mxp73g23', { exact: true })[22m
[2m    - locator resolved to <span data-v-5718b17b="" class="node-label" title="验收部门mxp73g23">验收部门mxp73g23</span>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is visible, enabled and stable[22m
[2m      - scrolling into view if needed[22m
[2m      - done scrolling[22m
[2m      - <div role="dialog" aria-modal="true" aria-label="添加用户" class="el-overlay-dialog" aria-describedby="el-id-1926-58">…</div> from <div class="el-overlay el-modal-dialog">…</div> subtree intercepts pointer events[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is visible, enabled and stable[22m
[2m      - scrolling into view if needed[22m
[2m      - done scrolling[22m
[2m      - <div role="dialog" aria-modal="true" aria-label="添加用户" class="el-overlay-dialog" aria-describedby="el-id-1926-58">…</div> from <div class="el-overlay el-modal-dialog">…</div> subtree intercepts pointer events[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    28 × waiting for element to be visible, enabled and stable[22m
[2m       - element is visible, enabled and stable[22m
[2m       - scrolling into view if needed[22m
[2m       - done scrolling[22m
[2m       - <div role="dialog" aria-modal="true" aria-label="添加用户" class="el-overlay-dialog" aria-describedby="el-id-1926-58">…</div> from <div class="el-overlay el-modal-dialog">…</div> subtree intercepts pointer events[22m
[2m     - retrying click action[22m
[2m       - waiting 500ms[22m

```
### 60-embedded-permissions.spec.mjs > Embedded permissions: person-only and alert-only readers cannot see nested task/alert data; authorized audit is masked

```text
Error: [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m200[39m
Received: [31m500[39m
```
