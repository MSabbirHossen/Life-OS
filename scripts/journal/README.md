# Journal questions

`questions.mjs` holds every question the journal asks, in English, Bangla and Arabic: 12 areas of life with 6 questions about the day and 2 about the week each, and the plan every area ends with. Change it there, then:

```bash
node scripts/journal/build.mjs          # writes the files below
node scripts/journal/build.mjs --check  # only says whether they are out of date
node server/testJournalQuestions.js
```

It writes `server/config/journalQuestions.js`, `client/src/config/journalQuestions.js` and `client/src/i18n/journalNames.js`.

## API

Public, no account needed, all three languages in every answer.

| Request | Gives |
|---|---|
| `GET /api/journal-questions?q=&area=&every=day\|week&limit=20&offset=0` | The list and the 12 areas |
| `GET /api/journal-questions/today?date=YYYY-MM-DD` | The question of that day |
| `GET /api/journal-questions/random?area=&every=&not=<id>` | Any other question |
| `GET /api/journal-questions/<id>` | One question, such as `deen-1` or `study-week-2` |

```json
{ "id": "deen-1", "area": "deen", "every": "day", "en": "…", "bn": "…", "ar": "…", "step": { "en": "…", "bn": "…", "ar": "…" } }
```

## Why our own

Looked for on 30 December 2026: no free public API for self-reflection questions turned up, only apps, a Python package and prompt lists without a stated licence. None had Bangla or Arabic, or questions about deen.

## Why it works this way

The questions are our own. The research is about the form, not about any single question.

- **Every answer ends with a plan (what, and when).** If-then plans helped people reach goals more than the goal alone: d = 0.65 over 94 studies ([Gollwitzer & Sheeran 2006](https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f)).
- **The last plan is shown again, and answers are counted by area.** Following progress helped people reach goals, d = 0.40 over 138 studies, and more when it was written down ([Harkin et al. 2016](https://eprints.whiterose.ac.uk/87431)).
- **"What did you learn", in your own words.** Reflecting on what was just learned improved later results ([Di Stefano et al.](https://papers.ssrn.com/abstract=2414478)).
- **"What would you say to a friend who had the same day?"** Looking at a hard day from a distance leads to less brooding ([Kross et al. 2005](https://rascl.studentorg.berkeley.edu/assets/files/kross_etal_2005_ps.pdf)).
- **Gratitude takes its turn instead of coming every day.** Expressing it was tested for wellbeing in 25 trials ([2023 review](https://link.springer.com/article/10.1007/s41042-023-00086-6)). How often is best is not settled.
- **Friday looks back on the week.** Taking yourself to account (muhasabah) is reported from Umar ibn al-Khattab; the chain has a gap, but scholars quote it ([source](https://hadithanswers.com/take-account-of-yourself-before-your-accountability-is-taken-by-allah/)). Friday itself is our choice.
