# Security Hardening Verification
- [x] Confirm the requested hardening was absent and identify available tests.
- [x] Run focused and complete test suites, production build, security scans, and dependency scan.
- [x] Exercise AI input limits/roles, server-owned finance-context construction, CSV formula escaping, and account deletion completion behavior with regression tests.
- [x] Record that the automatic build passed, a separate TypeScript-only result was unavailable, and the completed post-hardening deep scan reported no findings.
- [x] Report checks, dependency advisories, limitations, and required manual verification.

# GitHub and Documentation Preparation
- [x] Audit the real stack, routes, data model, environment-variable usage, deployment config, and Git ignore rules.
- [x] Write the portfolio README and safe `.env.example` placeholders.
- [ ] Update non-`.env` secret/build ignore patterns; the platform blocks edits, so this is waiting on the user's manual change.
- [x] Verify documentation and safety changes, inspect the final worktree, and report remaining publication tasks.
