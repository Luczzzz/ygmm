# Issue #91 browser acceptance evidence

Generated: 2026-12-15T20:28:07.167Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 00-entrypoints.spec.mjs > admin: deployed HTTPS entry shows demonstration identity and supports refresh | failed | 407 |

### 00-entrypoints.spec.mjs > admin: deployed HTTPS entry shows demonstration identity and supports refresh

```text
Error: page.goto: net::ERR_CONNECTION_REFUSED at https://localhost:18443/admin/
Call log:
[2m  - navigating to "https://localhost:18443/admin/", waiting until "load"[22m

```
