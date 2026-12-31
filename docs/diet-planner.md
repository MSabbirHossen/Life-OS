# Diet planner

Part of the Plan page (`/planner`) in the app, made and checked in together with the workouts through `/api/plan`; `/api/diet-plan` only ticks and swaps meals. The user answers questions about health, goal and food and gets seven days of meals. When the week is over, the next one is worked out from the meals, workouts and weigh-ins.

No AI is used when a plan is made: `server/testDietPlanner.js` fails if the planner starts calling one.

- `server/config/dietPlanData.js`: foods with portions, ways of eating, meals of a day. The numbers of each food stay in the food database.
- `server/utils/dietPlanner.js`: `buildWeek` (state → week) and `reviewWeek` (week + meals + workouts + weigh-ins + check-in → next state). Plain functions, no database.
- `server/utils/dietProfile.js`: checks the answers and refuses people the plan is not for.
- `server/models/DietPlan.js`: the plan, and one document per week with the `state` it was built from.
- `server/testDietPlanner.js`: the checks, with simulated people whose real need is not what the formula says.

## Which diets, and why

| Diet | In the app | Why |
| --- | --- | --- |
| Balanced plate | Yes | WHO advice, with the user's usual rice or bread |
| Mediterranean | Yes | Loses about as much weight as other named diets, from foods that are easy to keep up |
| DASH | Yes | Many vegetables, little fat; made for blood pressure. People who have high blood pressure are still sent to a doctor |
| More protein | Yes | Keeps muscle while losing weight, goes with workouts |
| Fewer carbs | Yes, 25–40% of energy | Similar to low fat after six months |
| Eating within 8 hours | Yes, as meal times | About as good as eating less at every meal, not better |
| Religious fasting | Yes, days and Ramadan | Suhoor, iftar and a late snack |
| Vegetarian, vegan, fish only | Yes, as food choices | Vegans are told about vitamin B12 |
| Keto, under 800 kcal, detox, single-food diets | No | Hard to keep up, not balanced, or only with a doctor |
| Alternate-day fasting | No | 1.3 kg more in trials, below the 2 kg that the authors call meaningful, and hard to live with |

What makes it personal: sex, age, body, work, training days and workout length (from the same answers as the [workouts](workout-planner.md#together-with-the-meals)), kitchen, foods left out, foods swapped away, meal times, fasting days and the weekly results.

## What the numbers rest on

"Read" means the page itself was read. "Abstract read" means only the abstract of the first paper in the row was read. "Summary" means only a search summary was seen, so check it before relying on the exact figure. "Known" was not looked up for this work.

| Rule in the planner | Based on | Seen as |
| --- | --- | --- |
| 400 g of vegetables and fruit, fat up to 30%, carbs 45–75%, salt under 5 g | [WHO, January 2026](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) | Read |
| DASH portions | [NHLBI](https://www.nhlbi.nih.gov/education/dash-eating-plan) | Read |
| Fasting about equal to eating less every day | [Semnani-Azad et al., BMJ 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12175170/), 99 trials | Abstract read |
| Small differences between named diets, smaller after 12 months | [Ge et al., BMJ 2020](https://pubmed.ncbi.nlm.nih.gov/32238384/), [Johnston et al., JAMA 2014](https://pubmed.ncbi.nlm.nih.gov/25182101/) | Abstract read |
| Resting need by Mifflin-St Jeor, within 10% for about 8 in 10 people | [Bias and accuracy, 2013](https://pubmed.ncbi.nlm.nih.gov/23631843/) | Abstract read |
| Need corrected from weight over time | [Sanghvi et al. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4515869/) use a fuller model; ours is a simple energy balance | Summary |
| The body saves 28% of exercise energy | [Careau et al. 2021](https://pubmed.ncbi.nlm.nih.gov/34453886/) | Abstract read |
| About 30% of adults write down too little food | [Poslusna et al. 2009](https://cambridge.org/core/services/aop-cambridge-core/content/view/S0007114509990602) | Summary |
| Writing food down goes with more weight lost; weak evidence | [Burke et al. 2011](https://pubmed.ncbi.nlm.nih.gov/21185970/) | Abstract read |
| At least 1,200 kcal for women and 1,500 for men; 500–750 kcal less than needed | [AHA/ACC/TOS 2013](https://pubmed.ncbi.nlm.nih.gov/24222017/), also in [Endotext](https://www.ncbi.nlm.nih.gov/books/NBK278952/) | Summary; the guideline itself was not read |
| Lose 0.5–1% a week, gain 0.25–0.5%, 1.6 g of protein per kg | See [workout-planner.md](workout-planner.md) | Summary |
| Suhoor 30–40%, iftar 40–50%, snacks 10–20% | [IDF-DAR](https://pmc.ncbi.nlm.nih.gov/articles/PMC7586529/table/T3) | Summary |
| Breaks from dieting lower hunger and do not cost fat loss | [Peos et al. 2021](https://pubmed.ncbi.nlm.nih.gov/33587549/) and [a trial in women](https://pubmed.ncbi.nlm.nih.gov/37181269/) | Abstract read |
| 2.0 l of water for women and 2.5 l for men, food included | [EFSA 2010](https://doi.org/10.2903/j.efsa.2010.1459) | Summary |
| Red meat twice a week at most | World Cancer Research Fund advice | Known |
| 7,700 kcal in a kilo of body weight | Common rule of thumb; the first weeks differ, since water goes first | Known |

NICE's guideline on weight management could not be opened, so nothing here rests on it.

The user sees these sources under "How it's worked out" (`client/src/components/diet/DietAbout.jsx`); keep the two together.

## Our own choices

No study gives these exact numbers. They are careful guesses and may be changed.

- Work: resting need times 1.3, 1.45 or 1.65. Logged exercise counts for 60%.
- Pace: 0.35, 0.5 or 0.75% of body weight a week down, 0.2, 0.3 or 0.45% up. Never more than 750 kcal or a quarter below the need.
- The need is corrected by half of what the results show, at most 150 kcal a week, and only from three weigh-ins over 12 days and 10 logged days. Without a log a third of the difference in pace counts.
- When the log says someone lives on less than 1.1 times their resting need, the log is taken to have holes, and food is not cut for it.
- The amount changes by at most 200 kcal from week to week. Losing over 1% a week, or two of hungry, tired and hard to follow, never gives less.
- Who eats over 10% more than planned gets a plan halfway between the two.
- After ten weeks of losing there is one week at the full need.
- A day counts as logged from 60% of the planned energy.
- Up to 250 kcal more on training days, taken from the other days.

## Safety

- **Any medical issue means no plan.** The first question asks for illness, daily medicine, serious allergy, eating disorders, pregnancy and breastfeeding. "Yes" gives no plan, and an unanswered question counts as unanswered. The server checks it as well.
- The question comes back every week. A "yes" ends the plan at once.
- The caution is always on the page: not medical advice, not made by AI, not checked by a doctor or dietitian.
- From 18 years. No weight loss from 65, none below a BMI of 18.5, no plan below 16.
- A BMI under 18.5 or from 35 gives the advice to see a doctor.

## With the rest of the app

- "I ate this" writes a normal `Meal` (`planWeekId`, `planSlot`). Whether a meal is ticked is read from the meal log, so a meal deleted on the Food page is no longer ticked.
- The account's `dailyCalorieGoal` follows the plan. When the plan ends, the old goal comes back, unless it was changed meanwhile.
- The protein, carbs and fat goals on the Food page are those of the planned day (`utils/dietGoals.js`). They go back to a share of the calorie goal when the plan ends or the user picks another calorie goal.
- Weight, height, age and target weight are the shared ones (`utils/bodyProfile.js`).
