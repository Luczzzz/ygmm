# #91 deployed browser acceptance

Public seams approved by the specification: real `/admin/` (RuoYi Vue3), `/h5/` (Vant), `/screen/`, including authorized detail links. Assertions read rendered product states, errors, counts, history and masked details. No database queries/assertions and no mocked API business responses. E–H and the screen supplement prepare independent fictional records through the public authenticated county API; A–D business actions all use UI.

## Run

Use the integrated Java/MySQL/Redis/Vue deployment. The obsolete Python UI is not a test target. Node 22+ and Chromium are needed; Playwright is pinned in the root package and lockfile.

```sh
npm ci
# Use the already-installed local browser, or omit this variable after npx playwright install chromium.
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/luc078500/.local/bin/chromium
export ACCEPTANCE_BASE_URL=https://localhost:18443
npm run acceptance
npm run acceptance:report
```

The default target is `https://localhost:18443`; self-signed HTTPS certificates are accepted. `ACCEPTANCE_PASSWORD` defaults to the fictional local demo password `Demo123!`. Accounts: county, station, officer, officer3 (same station), officer2 (other station), screen, sysadmin. Each role authenticates in an independent browser context; H5 contexts receive no geolocation permission. API fixture credentials are used only to prepare records, never to assert a business outcome.

**Prepare a dedicated fresh demo volume before the full run.** The suite does not reset data. The deployment owner runs the documented `scripts/demo-reset.sh --confirm-fictional-data` only for the isolated Compose demo; this stops that stack and removes its fictional database/session volumes. First boot must have two synthetic seed persons (`p-1001` station_a, `p-1002` station_b), no warnings, no tasks, no approved visits or prior backlog. Do not point acceptance at a shared or real-data environment. No cloud service is used.

A–D are one ordered test with named steps, so no later stage can pass independently of an earlier failure. The baseline is checked in UI. The full suite has one worker and zero retries; repeating A–D requires a fresh volume. E–H use unique names and independent records, taking UI metric baselines when relevant. G uses real future deadlines and the server clock: timely feedback is submitted before the deadline, transferred work after it, and timely work reviewed afterwards. No clock or storage manipulation hides overdue behavior.

```sh
npm run acceptance:list
# Tracer cycle on a fresh environment; then fix product and reset before the next mutating run.
npm run acceptance -- --grep 'A–D'
# A non-mutating entry-point tracer can run while deployment is being assembled.
npm run acceptance -- --grep 'admin: deployed'
```

## Observable coverage

| Spec | Browser observations |
| --- | --- |
| A | Two current-year warnings registered and verified, one station list assigned to officer/officer3; direct visit immediately pending sign; other-station empty list and assignee/status filters |
| B | Five mandatory field errors, no geolocation permission, submitted-only warnings count disposed 0; approve one/return one, 50% list, screen disposed 1/pending 1 within refresh cycle |
| C | Return reason, distinct original and resubmitted content, two feedback versions; sibling stays one version; stale reviewer repeats approval and receives conflict; 100%, warning 2/disposed 2/pending 0 |
| D | Station cannot review direct visit, county approves; visits 1 while warning count stays 2; masked details agree; completed controls absent; H5 logout and protected-link redirect |
| E | One person/two topics/two classifications, total and each topic +1; actual XLSX duplicate import/download, row 2 + reason/source/operator; original profile fields preserved |
| F | Other officer direct detail and feedback links reveal no unauthorized person; screen/system admin cannot open business detail; submitter has no self-review controls; state and screen counts unchanged |
| G | Pending-sign reassignment with reason/history; original assignee loses detail/sign access; new assignee submits after actual deadline and retains overdue; on-time first submission reviewed late stays non-overdue |
| H | Public API prepares previous-year valid, duplicate and invalid records; browser pending +1, annual valid/completed/rate unchanged; filtered duplicate/invalid rows excluded and reason visible |
| Supplement | Three HTTPS demo identities and reload; four topics; 24h feed vs rolling60m; missing integration label; actual browser offline refresh error preserving values, recovery, screen logout |
| Review regressions | Notes masked/preserved/explicitly cleared; duplicate create/update rejected with actionable Chinese reason; assigned-list selector beyond 200 tasks |
| System/account | Ordinary sysadmin department/role/dictionary/user UI CRUD; restricted new user; password change/old rejection/new login/logout; optional-department account does not break business |
| Embedded grants | Isolated county role temporarily person-only, then alert-only: nested records hidden; authorized audit fields masked; original grants always restored in finally |

The last embedded-permission test temporarily narrows **only the isolated demo county role** through authenticated public RuoYi system APIs. It restores original menu grants in `finally`. This mutation is approved for the local dedicated test deployment only; never run it on a shared demo or production accounts. All other system fixtures are synthetic and named uniquely.

## Evidence and honesty

Every execution generates `tests/browser/artifacts/acceptance.json` and `acceptance.md`, standard Playwright `results.json`, HTML report, and failing default-page screenshots/video/trace. Role contexts attach their own screenshots to the report; Playwright automatically collects their traces on failure. No duplicate manual tracing is started. Artifacts are ignored by git; preserve or copy them after a final run before another run overwrites them. `npm run acceptance:list` only discovers tests and never replaces execution evidence.

Only executed `passed` tests/steps count as passing. Failed, skipped, interrupted, absent and not-run scenarios are not passes. No expected-failure annotations, conditional skip, static mocks, or database checks turn an unavailable stack into success. A failure before A means A–H are still unverified.

`evidence/initial-red.json` and `.md` preserve the first actual Chromium run: `/admin/` failed with `net::ERR_CONNECTION_REFUSED` while the HTTPS stack was not yet running. That is a startup RED, not a demonstrated business regression or a business acceptance pass. Later actual split-run results and remaining failures are indexed in [evidence/README.md](evidence/README.md). Listing/Java availability alone is not acceptance evidence.
