# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:24:44.960Z
Target: https://localhost:18443
Run status: **passed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=passed, B=passed, C=passed, D=passed, E=passed, F=passed, G=passed, H=passed

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 00-entrypoints.spec.mjs > admin: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 945 |
| 00-entrypoints.spec.mjs > h5: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 443 |
| 00-entrypoints.spec.mjs > screen: deployed HTTPS entry shows demonstration identity and supports refresh | passed | 575 |
| 10-main-flow.spec.mjs > A–D: station warning list and direct visit update the same screen after review | passed | 134290 |
| 20-additional-scenarios.spec.mjs > E: multi-topic person counts once per scope; duplicate XLSX reports line and preserves original | passed | 13099 |
| 20-additional-scenarios.spec.mjs > F: non-assignee, screen and self-review attempts cannot expose or change another task | passed | 14078 |
| 20-additional-scenarios.spec.mjs > G: transferred task remains in department, old assignee loses access; only late first submission is overdue | passed | 52087 |
| 20-additional-scenarios.spec.mjs > H: last-year backlog adds pending only; duplicate and invalid warnings do not affect annual metrics | passed | 36722 |
| 30-screen-resilience.spec.mjs > Screen: 24h map/feed and rolling 60m differ; missing integration and offline refresh do not become zero | passed | 32170 |
| 40-review-regressions.spec.mjs > Profile protection: masked notes survive unrelated edits, explicit clear removes them, manual duplicates never overwrite | passed | 11114 |
| 40-review-regressions.spec.mjs > H5: list selector includes the older assigned list beyond the first 200 tasks | passed | 2696 |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | passed | 19823 |
| 50-system-administration.spec.mjs > Account lifecycle: disposable officer changes password, old login fails, new login works and logout protects details | passed | 2076 |
| 55-null-department.spec.mjs > Optional department: a legitimate unassigned account does not break login or county business | passed | 3242 |
| 60-embedded-permissions.spec.mjs > Embedded permissions: person-only and alert-only readers cannot see nested task/alert data; authorized audit is masked | passed | 7387 |

