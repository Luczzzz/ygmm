# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:15:42.163Z
Target: https://localhost:18443
Run status: **passed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | passed | 23441 |
| 50-system-administration.spec.mjs > Account lifecycle: disposable officer changes password, old login fails, new login works and logout protects details | passed | 2148 |
| 55-null-department.spec.mjs > Optional department: a legitimate unassigned account does not break login or county business | passed | 3724 |
| 60-embedded-permissions.spec.mjs > Embedded permissions: person-only and alert-only readers cannot see nested task/alert data; authorized audit is masked | passed | 8055 |

