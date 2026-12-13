# Development Log — Life-OS Mobile v1

Each entry records verified, completed work only. Commit hashes refer to `feature/mobile-v1` unless noted otherwise.

Entry format:

```
## YYYY-MM-DD — <phase / task>
- Changed:
- Files:
- Checks:
- Commits:
- Remaining issues:
```

---

## 2026-12-13 — Git workflow preparation

- Changed: created the `feature/mobile-v1` branch from `main` at `7f7cb53`; added the Git workflow audit and this log.
- Files: `docs/development/GIT-WORKFLOW-AUDIT.md`, `docs/development/DEVELOPMENT-LOG.md`
- Checks: reviewed the documentation diff, ran a secret scan of staged files, and confirmed that only the intended files were staged.
- Commits: see `git log --oneline main..feature/mobile-v1`. (A commit can't list its own hash, so hashes for this entry are recorded in the next entry.)
- Remaining issues:
  - Uncommitted lockfile changes (`package-lock.json`, `client/package-lock.json`, `server/package-lock.json`) and the untracked `CLAUDE.md` are left for the owner to decide on.
  - The `gh` CLI is not installed, so branch protection and PR settings were not verified.
  - Nothing has been pushed.

## 2026-12-13 — Phase 0: repository and architecture audit

- Changed: audited the repository and the live deployment; documented the architecture, modules, routes, API, auth, quality baseline, mobile compatibility, security findings and a recommended sequence. No application code was changed.
- Files: `docs/mobile/PHASE-0-AUDIT.md`, `docs/mobile/API-INVENTORY.md`
- Checks:
  - `npm run lint` (client): 0 errors, 106 warnings
  - `npm run build`: passed
  - `npm run test:features`: 13/13 passed
  - Live probes: `/api/health` returned `connected`; CORS preflight from `capacitor://localhost` and `https://localhost` returned HTTP 500
  - Toolchain check: no Xcode, JDK or Android SDK on this machine
- Commits:
  - Git preparation (previous entry): `8c4d980` docs(git): add Git workflow audit for mobile v1; `6082f7d` docs(git): add mobile development log
  - This entry: `42f8b57` docs(mobile): add Phase 0 repository and architecture audit; `6c09110` docs(mobile): add API endpoint inventory
- Remaining issues:
  - Critical security finding S1 (anyone can sign in as any account through `/api/auth/google`) is live in production
  - Decisions D1–D7 are open (see the audit, section 10)
  - The native toolchains are not installed
