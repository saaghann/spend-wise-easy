# SpendWise Security Hardening

## Changes
- Restrict AI conversation input to user messages, bound request sizes, and compute financial context server-side from the authenticated user's own RLS-protected records.
- Escape spreadsheet formula-leading values in CSV cells while keeping exports limited to the already-loaded signed-in user's records.
- Make account deletion stop on every cleanup error and report completion only after all caller-owned financial and profile data is removed and auth deletion succeeds.
- Add focused regression tests for AI input-role validation and CSV formula escaping, then run them and the existing typecheck/build checks.

## Boundaries
- No database schema changes, account/data edits, auth or password-recovery changes, UI redesign, or unrelated dependency changes.
- The existing account deletion path remains server-authorized with the authenticated user ID; no public/admin endpoint is added.

## Verification
- Run focused tests, typecheck/build, then re-run security and dependency scans where fixes affect their findings.
