# Git Workflow Audit — Life-OS Mobile v1

Audit date: 2026-12-13

## 1. Repository status at audit time

| Item | Value |
| --- | --- |
| Branch at audit start | `main`, in sync with `origin/main` |
| HEAD | `7f7cb53` fix(dashboard): initialize default pending salah state when summary data is absent |
| Total commits | 159 (first 2026-09-09, latest 2026-09-30) |
| Local branches | `main` only (before `feature/mobile-v1` was created) |
| Remote branches | `origin/main` only (checked with `git ls-remote`) |
| Tags / releases | None |
| GitHub Actions | None (`.github/` does not exist) |

### Uncommitted work found (kept as-is, not committed)

| Path | State | Notes |
| --- | --- | --- |
| `package-lock.json` | modified | Dependency version bumps from a local `npm install` (for example `@mongodb-js/saslprep` 1.5.4 → 1.6.3, `body-parser` 2.3.0 → 2.4.0) |
| `client/package-lock.json` | modified | Same kind of lockfile drift |
| `server/package-lock.json` | modified | Same kind of lockfile drift |
| `CLAUDE.md` | untracked | Contributor guidance for Claude Code |

None of these were staged, reset, stashed or committed. They went over to `feature/mobile-v1` unchanged when the branch was created with `git switch -c`. The owner decides whether to commit them, and on which branch.

## 2. Remotes

| Name | URL |
| --- | --- |
| `origin` | `https://github.com/MSabbirHossen/Life-OS.git` (fetch and push) |

`git ls-remote origin` succeeds over HTTPS, so read access works. Push access was not tested, because pushing is not authorized.

## 3. Commit conventions observed

- 155 of 159 commit subjects follow Conventional Commits (`type(scope): description`).
- Common scopes: `dashboard`, `time`, `finance`, `fasting`, `islamic`, `study`, `ui`, `dates`, `routing`.
- A few older commits have no scope (for example `feat: add Card component and FinanceTracker page`).
- History is linear on `main`, with no merge commits from feature branches. All work so far was committed straight to `main`.

## 4. Ignore rules and tracked files

- The root `.gitignore` covers `node_modules/`, all `.env*` variants, `dist/`, `build/`, logs, OS and editor files, `scratch/` and `tmp/`.
- `client/.gitignore` and `server/.gitignore` ignore `.env` and `.env.*` but keep `!.env.example`.
- The only env files tracked are `client/.env.example` and `server/.env.example`. Both contain placeholders only; no real secrets were found.
- No `dist/` or `node_modules/` paths are tracked.
- **Gap for mobile:** nothing covers native build outputs or signing material yet. Before Capacitor is added, the ignore rules need entries for:
  - Android: `android/app/build/`, `android/.gradle/`, `android/local.properties`, `*.keystore`, `*.jks`
  - iOS: `ios/App/Pods/`, `ios/App/build/`, `DerivedData/`, `*.p12`, `*.mobileprovision`, `*.cer`
  - Capacitor: copied web assets (`android/app/src/main/assets/public`, `ios/App/App/public`)

  Capacitor's generated platform folders ship their own `.gitignore` files that cover most of this. Review them when they are generated; do not add rules ahead of time.

## 5. GitHub synchronization

| Check | Result |
| --- | --- |
| Remote URL correct | Yes: `MSabbirHossen/Life-OS` |
| `main` tracks `origin/main` | Yes |
| `feature/mobile-v1` upstream | None (local only; no push was authorized) |
| Branch protection / PR conventions | **Not verified.** The `gh` CLI is not installed, and no authenticated API access was used. |
| CI checks | None in the repository |

**Blocker:** checking branch protection, PR settings or Actions needs either the `gh` CLI (`brew install gh` then `gh auth login`) or a look at GitHub repository settings in the browser.

## 6. Identified risks

1. **No CI.** Nothing automatically checks lint, build or the server test scripts on push. Regressions in the web app could go unnoticed while mobile work goes on.
2. **No test runner.** `server/test*.js` are standalone scripts. There are no client tests at all.
3. **Direct-to-main history.** With no branch protection (unverified), an accidental push to `main` would go straight to production (Vercel deploys from the repository).
4. **Uncommitted lockfile drift.** If these files get mixed into mobile commits, dependency changes would be hard to trace. Commit them separately (for example `build(deps): refresh lockfiles`) or discard them; that is the owner's decision.
5. **Native signing material.** Android keystores and iOS certificates must never be committed. Ignore rules for them are not in place yet (see section 4).
6. **Large generated native projects.** `android/` and `ios/` add many files. Commit them in a dedicated commit right after generation, so later diffs stay readable.

## 7. Recommended branching and commit strategy

### Branches

```
main                      stable, production (Vercel)
└── feature/mobile-v1     integration branch for all mobile work
    ├── feature/mobile-capacitor
    ├── feature/mobile-navigation
    ├── feature/mobile-auth
    ├── fix/mobile-<topic>
    ├── test/mobile-<topic>
    └── docs/mobile-<topic>
```

- No mobile work is committed on `main`.
- Short-lived branches start from `feature/mobile-v1` and are merged back into it.
- `feature/mobile-v1` is merged into `main` through a reviewed pull request only, once the web regression checks pass.
- No force-push, history rewriting, amending of existing commits or branch deletion without explicit permission.

### Commits

- One logical change per commit, in the format `<type>(<scope>): <description>`.
- Types: `feat`, `fix`, `refactor`, `test`, `docs`, `style`, `perf`, `build`, `ci`, `chore`.
- Mobile scopes: `mobile`, `capacitor`, `android`, `ios`, `auth`, `nav`, plus the existing module scopes.
- Stage files explicitly (`git add <path>`), check with `git diff --cached` before every commit, and never use `git add .` or `-A` while unrelated changes are present.
- Before each commit, run the targeted check (`npm run lint` in `client/`, `npm run build`, or the relevant `node server/test*.js`), and run broader checks at milestones.
- Record each milestone in `docs/development/DEVELOPMENT-LOG.md` with its commit hash.
- Local commits are authorized. Pushing, opening PRs, merging and changing GitHub settings each need explicit approval.
