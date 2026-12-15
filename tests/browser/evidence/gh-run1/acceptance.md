# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:04:25.233Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=passed, H=failed

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue | passed | 51816 |
| 20-additional-scenarios.spec.mjs > H: last-year backlog adds pending only; duplicate and invalid warnings do not affect annual metrics | failed | 35650 |

### 20-additional-scenarios.spec.mjs > H: last-year backlog adds pending only; duplicate and invalid warnings do not affect annual metrics

```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoContainText[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByRole('row').filter({ hasText: '验收mxp6udiw跨年档案' })
Expected substring: [32m"不计入有效预警"[39m
Error: strict mode violation: getByRole('row').filter({ hasText: '验收mxp6udiw跨年档案' }) resolved to 4 elements:
    1) <tr class="el-table__row">…</tr> aka getByRole('row', { name: '选择当前行 验收mxp6udiw跨年档案 防性侵 2026/12/16 05:00:50 无效 不计入有效预警 未下发 城关派出所（虚构演示） 查看详情' })
    2) <tr class="el-table__row">…</tr> aka getByRole('row', { name: '选择当前行 验收mxp6udiw跨年档案 防性侵 2026/12/16 05:01:50 重复 不计入有效预警 未下发 城关派出所（虚构演示） 查看详情' })
    3) <tr class="el-table__row">…</tr> aka getByRole('row', { name: '选择当前行 验收mxp6udiw跨年档案 防性侵 2025' })
    4) <tr class="el-table__row">…</tr> aka getByRole('row', { name: '选择当前行 验收mxp6udiw跨年档案 防性侵 2026/12/16 05:02:48 有效 待处置 未下发 城关派出所（虚构演示） 查看详情' })

Call log:
[2m  - Expect "toContainText" getByRole('row').filter({ hasText: '验收mxp6udiw跨年档案' }) with timeout 10000ms[22m
[2m  - waiting for getByRole('row').filter({ hasText: '验收mxp6udiw跨年档案' })[22m

```
