# Workout planner

`/planner` in the app, `/api/workout-plan` on the server. The user gives a goal and gets one week. When the week is over, the next one is worked out from what was really done.

- `server/config/workoutPlanData.js`: the exercises to choose from, splits and day types.
- `server/utils/workoutPlanner.js`: `buildWeek` (state → week) and `reviewWeek` (week + results + weigh-ins + check-in → next state). Plain functions, no database.
- `server/models/WorkoutPlan.js`: the plan, and one document per week with the `state` it was built from.
- `server/testWorkoutPlanner.js`: the checks, with long simulated runs.

## Together with the meals

`/api/plan` makes this plan and the [diet plan](diet-planner.md) from one set of answers (`server/utils/planAnswers.js`), so nobody answers a question twice.

| Goal | Food |
| --- | --- |
| Lose fat | Less than needed, at the chosen pace |
| Build muscle | More than needed, at the chosen pace |
| Lose fat and build muscle, get stronger | As much as needed, with 1.6 g of protein per kg |
| Get fit and healthy | As much as needed |

- Training days and the length of a workout go to the meals: those days get more food.
- One check-in plans both next weeks. With meals it comes on the last day of the week, also when all workouts are done earlier, so both weeks start on the same day.
- Only the meals answer to the body weight. Without meals, the workouts change the cardio and give advice about food; doing both would correct the same thing twice.
- Protein and the weeks to the target come from the meal plan on both pages.
- Adding meals in the middle of a week starts a new week for both on that day.
- A medical issue ends the meals and makes the workouts gentler.

That food follows the goal in this way is our own choice, except where the table below or the diet page names a source.

## What the numbers rest on

"Read" means the page itself was read. "Summary" means the site blocked it and only a search summary was seen, so check it before relying on the exact figure.

| Rule in the planner | Based on | Seen as |
| --- | --- | --- |
| About 10 sets a week or more for a muscle, big muscles twice a week, no need to train to failure | [ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/) | Summary |
| 8–12 reps for beginners, raise the weight by 2–10% | [ACSM 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/) | Summary |
| A helping muscle counts as half a set, and extra sets help less and less | [Pelland et al., preprint](https://sportrxiv.org/index.php/server/preprint/view/460) | Summary |
| 150–300 minutes of cardio a week, strength on 2+ days, balance work from 65 | [WHO](https://www.who.int/news-room/fact-sheets/detail/physical-activity) | Read |
| An easy week every 4–8 weeks, with fewer sets | [Bell et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/), agreement between coaches, not a trial | Read |
| More cardio for fat loss | [Jayedi et al. 2024](https://pubmed.ncbi.nlm.nih.gov/39724371/) | Summary |
| Lose 0.5–1% of body weight a week | [Helms et al. 2014](https://pubmed.ncbi.nlm.nih.gov/24864135/) | Summary |
| Gain 0.25–0.5% a week | [Iraki et al. 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/) | Summary |
| About 1.6 g of protein per kg | [Morton et al. 2018](https://pubmed.ncbi.nlm.nih.gov/28698222/) | Summary |

## Our own choices

No study gives these exact numbers. They are careful guesses and may be changed.

- Sets per muscle by experience: 8, 11 or 14, times a factor for the goal.
- After a good week 7% more sets; after a poor one 15% less; after a long break 20% less, with 10% lighter weights.
- When there is less to do, the week always has fewer sets than the one before, also on short days where time was already the limit. Good weeks raise that limit again by about 7%.
- Calves and abs come last in a day. When they would get nothing, they take free time first, then the place of a small exercise whose muscles keep at least half of their target (a quarter for one that was already there last week). A focus exercise never gives up its place. If there is still no time for calves, the week has the tip that more time helps.
- Half the sets in an easy week, after 5 weeks (7 for beginners).
- First weights, marked "guess" in the app.
- Reps go up first, then the weight. This is common practice, but we found no study that tests it directly.
- Body weight changes the plan only after 3 weigh-ins over at least 12 days.

## How to do each exercise

`client/src/i18n/exerciseGuides.js` holds a guide for every exercise a plan can use: the movement, where each part of the body goes, the breathing and three things to avoid, in English, Bangla and Arabic. Lines that many exercises share are written once in `GUIDE_LINES`. `node server/testWorkoutPlanner.js` fails when an exercise in the plan data has no guide.

- Breathing (out on the effort, in on the way back, never held): [Mayo Clinic](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842). Seen as: Summary.
- Pull the bar down in front, not behind the neck: [NASM](https://blog.nasm.org/biomechanics-of-the-lat-pulldown). Seen as: Summary.
- Everything else is common coaching advice, written for this app. No trainer or physiotherapist has checked it.

## Safety

- From 16 years. No fat-loss plan under 18, and no target below a BMI of 18.5.
- A health condition or age 65+ gives a gentler plan.
- A painful joint removes the exercises that load it. A muscle can then get no sets at all.
- This is general advice, not medical care, and the app says so.
