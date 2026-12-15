# Issue #91 browser acceptance evidence

Generated: 2026-12-15T21:09:04.874Z
Target: https://localhost:18443
Run status: **failed**

Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.

A–H: A=not-run, B=not-run, C=not-run, D=not-run, E=not-run, F=not-run, G=not-run, H=not-run

| Scenario | Actual status | Duration (ms) |
| --- | --- | ---: |
| 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages | failed | 24788 |

### 50-system-administration.spec.mjs > System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages

```text
Error: [2mexpect([22m[31mpage[39m[2m).not.[22mtoHaveURL[2m([22m[32mexpected[39m[2m)[22m failed

Expected pattern: not [32m/\/login(?:[?#]|$)/[39m
Received string: [31m"https://localhost:18443/admin[7m/login[27m"[39m
Timeout: 10000ms

Call log:
[2m  - Expect "not toHaveURL" with timeout 10000ms[22m
[2m    4 × locator resolved to <html class="nprogress-busy">…</html>[22m
[2m      - unexpected value "https://localhost:18443/admin/login"[22m
[2m    20 × locator resolved to <html class=" ">…</html>[22m
[2m       - unexpected value "https://localhost:18443/admin/login"[22m

```
