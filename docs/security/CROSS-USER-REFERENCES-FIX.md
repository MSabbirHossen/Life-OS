# F2 Hotfix: Cross-User Document References

**Branch:** `hotfix/cross-user-references`, from `main` at `7f7cb53` (verified against `origin/main` on 2026-12-15)
**Status:** committed locally. **Do not push** until it is ready to deploy: the repository is public, and this document describes the vulnerability.

## Root cause

Some controllers saved MongoDB ObjectIds that the client sent, as references to other documents, without checking that the caller owns those documents. Mongoose `populate()` then loaded the referenced documents with no owner filter. All the other queries in the API are correctly limited to `req.user._id`; the leak came only from following these unvalidated references.

## Vulnerable endpoints (before this fix)

| Endpoint | Field | Effect |
| --- | --- | --- |
| `POST /api/study`, `PUT /api/study/:id` | `topicId` | The response, and every later `GET /api/study`, showed another user's topic `title`, `subject`, `status` and chapter counts |
| `POST /api/goals`, `PUT /api/goals/:id` | `linkedHabitIds` / `linkedHabits` | `GET /api/goals` returned another user's **full** Habit documents: name, description, category, frequency and owner `userId` |
| `POST /api/study`, `PUT /api/study/:id` | `goalId`, `habitId` | Foreign IDs were stored. Never populated, so no data leaked (integrity issue only) |
| `POST /api/study/topics`, `PUT /api/study/topics/:id` | `linkedGoalId` | The same as above |
| All of the above | any reference field | Malformed IDs caused a **500** whose message echoed Mongoose's cast error |

Exploiting it required knowing the victim's document ObjectId. Any logged-in account could do it, including the public demo account. Nothing could be written to the victim's data.

## Ownership checks implemented (`server/utils/ownership.js`)

| Reference | Policy | Response |
| --- | --- | --- |
| Study session `topicId` (populated) | Must belong to the caller | Foreign **or** missing → `404 Study topic not found` (identical, so existence is not revealed). Malformed → `400` |
| Goal `linkedHabitIds` / `linkedHabits` (populated) | **Every** ID must belong to the caller; a mixed list is rejected as a whole | `404 One or more habits not found`. Malformed or not an array → `400` |
| Session `goalId` / `habitId`, topic `linkedGoalId` (not populated) | Stored only if owned by the caller | Foreign or missing → dropped (stored as none), request succeeds. Malformed → `400` |
| All populates | `match: { userId: req.user._id }` | References stored **before** this fix are not resolved: the topic comes back as `null`, and foreign habits are left out |

Other details:
- Empty values (`''`, `null`) still mean "no reference", as before.
- Accepted ID formats: a 24-character hex string, an ObjectId, or `{ _id }`. Objects such as `{ "$ne": null }` and 12-character strings are rejected.
- Why optional links are dropped rather than rejected: the study page sends back the stored `goalId` when editing a session, and fills a topic's `linkedGoalId` in automatically. Deleting a goal doesn't clear those links. Rejecting them would have blocked users from editing their own sessions after deleting a goal, a regression covered by test 7c.

## Related audit (other references in the server)

| Reference | Result |
| --- | --- |
| `HabitLog.habitId` (toggle, heatmap) | Safe: the habit is looked up with `userId`, and the heatmap filter is scoped to the user |
| `Meal.foodItemId`, `Workout.workoutTypeId` | Safe: set only on the server, from lookups scoped to the user |
| Fasting `protocolId` | A plain string, not a document reference |
| `...req.body`, `Object.assign(doc, req.body)`, client-supplied `userId` | None found |
| Every other `find` / `update` / `delete` / `distinct` call | Scoped by `req.user._id` (see the demo-account investigation, section 6) |
| `populate()` calls | All 4 are now owner-filtered |

There are no other confirmed findings of this class. Out of scope and unchanged (from earlier reports): the profile endpoint changes the email or password with no current-password check, and the demo account is seeded in production.

## Tests

`server/testCrossUserReferences.js` uses a throwaway in-memory MongoDB and calls the controllers directly. It has 14 checks, covering the 10 required scenarios plus already-stored foreign references (2b, 5b), the optional links (7b) and the stale-link case (7c).

| Run | Result |
| --- | --- |
| Against the unfixed code (`main` in a temporary worktree) | 4 passed, **10 failed**: only the legitimate-workflow checks pass |
| Against this branch | **14 passed**, 0 failed |
| `testAllRequirements` (`npm run test:features`), `testStreakAndAuth`, `testGoogleAndEmailAuth`, `testM4` | Passed |
| `testAllFeatures`, `testM2`, `testM6M7`, `testHealth`, `testNewModules` (HTTP, against a local server with an in-memory DB) | Passed |
| HTTP probe with two throwaway local accounts | Foreign topic → 404, foreign habit → 404, `{"$ne":null}` → 400, own topic → 201 |
| `testM3`, `testM5` | Failed, **identically to `main`** (finance-summary and nutrition assertions). These are pre-existing, not regressions |
| `testDb` | Not applicable: it needs a real `MONGODB_URI` and was not pointed at any database |

The server has no lint or build script. All changed files pass `node --check`. No client code changed.

Run it with: `node server/testCrossUserReferences.js`. No npm script was added, to avoid a `package.json` conflict with the S1 branch.

## Behavior changes for clients

- `POST` and `PUT` on `/api/study` with a topic the user doesn't own, or that no longer exists: before, 201/200 with a dangling or foreign reference; now **404**. The web client only offers the user's own topics.
- Goals with habit IDs the user doesn't own: before, 201/200; now **404**.
- Malformed reference IDs: before, **500**; now **400**.
- A stale `goalId`, `habitId` or `linkedGoalId` is now cleared on save instead of kept.

## Deployment and verification checklist

1. **Deploy S1 first** (`hotfix/auth-account-takeover`), which is already public. This fix can go out right after it.
2. Review: `git log --oneline main..hotfix/cross-user-references`.
3. The two branches touch different files except `server/utils/` (each adds its own new file), so a merge conflict is not expected.
4. Push, open a PR, merge and let Vercel deploy. Each step needs owner approval.
5. **Verify in production with your own account only:**
   - The Goals page lists linked habits.
   - Logging a study session with a topic works.
   - Editing a session and a topic works.
6. Optional, read-only check in Atlas for past abuse:
   - Study sessions whose `topicId` points at a topic with a different `userId`.
   - Goals whose `linkedHabitIds` include habits with a different `userId`.

   The fix already stops these from being shown. Remove them only after review.
7. **Rollback:** redeploy the previous Vercel deployment or revert the merge. Rolling back re-opens the leak. There are no schema or data migrations, so rollback is safe.
