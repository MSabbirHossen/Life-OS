import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Dumbbell, Lightbulb, Play, Salad, Settings2, ShoppingBasket, Sparkles, Target, Utensils } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePlan } from '../hooks/usePlan';
import { useWeightUnit } from '../hooks/useWeightUnit';
import api from '../utils/api';
import { notifyGuestAction, showSuccessToast } from '../utils/alerts';
import { getFormattedDate } from '../utils/dateHelpers';
import { formatDuration, formatLongDate } from '../utils/hijri';
import { comma } from '../utils/locale';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { between, currentWeekOf, dayTypeKey, daysOfWeek, fill, nextDayOf, weekWith } from '../utils/plannerView';
import { Bar, BentoHeader, Big, Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ExerciseThumb } from '../components/ExerciseInfo';
import { FoodThumb } from '../components/FoodInfo';
import { Choices } from '../components/FormKit';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { LoadingScreen } from '../components/LoadingScreen';
import { Modal } from '../components/Modal';
import { DietAbout } from '../components/diet/DietAbout';
import { DietCaution } from '../components/diet/DietCaution';
import { DietReview } from '../components/diet/DietReview';
import { shoppingList, useAmount } from '../components/diet/dietText';
import { DayCard } from '../components/planner/DayCard';
import { DayMeals } from '../components/planner/DayMeals';
import { DayPart } from '../components/planner/DayPart';
import { DayWorkout } from '../components/planner/DayWorkout';
import { PlanAbout } from '../components/planner/PlanAbout';
import { CheckInTile, PlanDialogs } from '../components/planner/PlanDialogs';
import { SessionModal } from '../components/planner/SessionModal';
import { WeekReview } from '../components/planner/WeekReview';

const SHORT = { day: 'numeric', month: 'short' };

const Tips = ({ title, tips }) => (
  <Tile tone="indigo" title={title}>
    {tips.map((tip) => (
      <p key={tip} className="flex gap-2.5 text-sm">
        <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{tip}</span>
      </p>
    ))}
  </Tile>
);

// A day with only one of the two needs no headings.
const DayParts = ({ workout, exercises, meals, mealNames }) => {
  const { t } = useLanguage();
  if (!workout || !meals) return workout || meals;
  return (
    <div className="grid lg:grid-cols-2 gap-3 items-start">
      <DayPart icon={Dumbbell} title={t('subnav.fitness')} summary={exercises}>{workout}</DayPart>
      <DayPart icon={Utensils} title={t('planner.meals')} summary={mealNames} startOpen>{meals}</DayPart>
    </div>
  );
};

/** The workouts and the meals of a week on one page, day by day. */
export const Planner = ({ selectedDate }) => {
  const { user } = useAuth();
  const { t, language, num, qty, name } = useLanguage();
  const units = useWeightUnit();
  const amount = useAmount();
  const today = getFormattedDate();
  const date = selectedDate || today;

  const [shown, setShown] = useState(null); // number of the week picked from the list, or null for the chosen day's
  const [openDay, setOpenDay] = useState(null);
  const [session, setSession] = useState(null); // date of the workout being written down
  const [swap, setSwap] = useState(null); // { part, week, date, line }
  const [about, setAbout] = useState(false);
  const [shopping, setShopping] = useState(false);
  const planner = usePlan((number) => {
    setShown(number);
    setOpenDay(null);
  });
  const { loading, failed, busy, load, send, change, diet } = planner;

  // Another day brings its own week.
  useEffect(() => {
    setShown(null);
    setOpenDay(null);
  }, [date]);

  const { plan, weeks, history } = planner.workout;
  const lastWeek = weeks.at(-1);
  const week = weeks.find((w) => w.number === shown) ?? weekWith(weeks, date) ?? currentWeekOf(weeks, today);
  // Only the newest week can be changed: the ones before it have been counted.
  const canChange = Boolean(week) && week === lastWeek;
  const nextDay = week && canChange ? nextDayOf(week, today) : null;
  const days = week ? daysOfWeek(week, diet.weeks) : [];
  const dateDay = shown === null ? days.find((d) => d.date === date) : null;
  const todayDay = days.find((d) => d.date === today);
  const opened = openDay ?? dateDay?.date ?? (date === today || shown !== null ? (todayDay ?? nextDay)?.date : null);
  const sessionDay = week?.days.find((d) => d.date === session) ?? null;

  const editDay = (part, when, edit) =>
    change(part, (now) => ({ ...now, weeks: now.weeks.map((w) => ({ ...w, days: w.days.map((d) => (d.date === when ? edit(d) : d)) })) }));

  // A guest's ticks only change the page.
  const guestDay = (day, { status, results }) => {
    editDay('workout', day.date, (d) => ({
      ...d,
      status,
      exercises: d.exercises.map(({ result: _before, ...line }) => (status === 'done' ? { ...line, result: results[line.slot] } : line)),
    }));
    notifyGuestAction();
    return true;
  };
  const saveDay = async (day, body) => {
    const saved = user
      ? await send(() => api.put(`/workout-plan/weeks/${week._id}/days/${day.date}`, { ...body, today }), 'workout')
      : guestDay(day, body);
    if (saved) setSession(null);
    if (saved && user) notifyStreakUpdate();
    if (saved && user && body.status === 'done') showSuccessToast(t('planner.log.saved'));
    return Boolean(saved);
  };

  const eat = async (mealWeek, day, meal) => {
    const eaten = !meal.eaten;
    if (user) {
      const saved = await send(() => api.put(`/diet-plan/weeks/${mealWeek._id}/days/${day.date}/meals/${meal.slot}`, { eaten, today }), 'diet');
      if (saved && eaten) showSuccessToast(t('diet.day.saved'));
      return;
    }
    editDay('diet', day.date, (d) => {
      const meals = d.meals.map((m) => (m.slot === meal.slot ? { ...m, eaten } : m));
      const lines = meals.filter((m) => m.eaten).flatMap((m) => m.lines);
      const sum = (field) => Math.round(lines.reduce((all, l) => all + l[field], 0));
      return { ...d, meals, eaten: lines.length ? { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') } : null };
    });
    notifyGuestAction();
  };

  const doSwap = async (toId) => {
    if (busy) return;
    const path = swap.part === 'diet' ? 'diet-plan' : 'workout-plan';
    const saved = await send(() => api.put(`/${path}/weeks/${swap.week._id}/days/${swap.date}/swap`, { slot: swap.line.slot, toId }), swap.part);
    if (saved) setSwap(null);
  };

  if (loading) return <LoadingScreen fullScreen={false} size="md" />;

  if (!plan) {
    return (
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <BentoHeader title={t('planner.title')} subtitle={t('planner.noPlanSubtitle')} />
        {failed ? (
          <LoadErrorNotice onRetry={load} />
        ) : (
          <Tile tone="teal" title={t('planner.intro.title')}>
            <ol className="m-0 p-0 list-none grid gap-4 sm:grid-cols-3">
              {['one', 'two', 'three'].map((key, i) => (
                <li key={key} className="flex sm:flex-col gap-3">
                  <Big>{num(i + 1)}</Big>
                  <span className="text-[15px]">{t(`planner.intro.${key}`)}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => planner.openForm()} className={`${pill.base} ${pill.primary} self-start mt-2`}>
              <Target className="w-4 h-4" aria-hidden="true" />
              {t('planner.make')}
            </button>
          </Tile>
        )}
        <DietCaution onAbout={() => setAbout(true)} />
        <PlanAbout />
        <DietAbout isOpen={about} onClose={() => setAbout(false)} />
        <PlanDialogs plan={planner} />
      </div>
    );
  }

  const { profile } = plan;
  const hasMeals = Boolean(diet.plan);
  const ill = planner.answers?.medical === true;
  const food = (dateDay ?? todayDay ?? days.find((d) => d.food))?.food ?? null;
  const mealWeek = days.find((d) => d.food === food && food)?.mealWeek ?? days.findLast((d) => d.mealWeek)?.mealWeek ?? null;
  const eatenKcal = food?.eaten?.kcal ?? 0;
  const list = shoppingList(days.flatMap((d) => d.food ?? []));

  const doneCount = week.days.filter((d) => d.status === 'done').length;
  const over = canChange && planner.due;
  const heading = !nextDay
    ? ''
    : nextDay.date === today
      ? t('planner.today.title')
      : fill(t(nextDay.date > today ? 'planner.today.nextTitle' : 'planner.today.missedTitle'), { day: formatLongDate(nextDay.date, language, { weekday: 'long' }) });
  const reached = week.review?.notes.some((n) => n.code === 'reached');
  // With meals, their pace counts.
  const weeksLeft = plan.fed ? plan.weeksLeft : (lastWeek.review?.weeksLeft ?? plan.weeksLeft);
  const tips = [
    ...week.tips.map((tip) => t(`planner.tips.${tip}`)),
    week.cardio.walk > 0 && fill(t('planner.tips.walk'), { time: formatDuration(week.cardio.walk, language) }),
    profile.healthCondition && t('planner.form.healthNote'),
  ].filter(Boolean);
  const foodTips = mealWeek && [fill(t('diet.tips.water'), { n: num(mealWeek.water) }), ...mealWeek.tips.map((tip) => t(`diet.tips.${tip}`)), t('diet.tips.recipes')];
  const mealReview = mealWeek?.review;
  // The look back on a week is kept with the week after it. A week that was cut short has none.
  const past = history.filter((w) => w.review).map((w) => ({ ...w, meals: diet.history.find((m) => m.startDate === w.startDate)?.review }));

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {failed && <LoadErrorNotice onRetry={load} />}
      <BentoHeader
        title={t('planner.title')}
        subtitle={fill(t('planner.weekDates'), {
          n: num(week.number), a: formatLongDate(week.startDate, language, SHORT), b: formatLongDate(week.endDate, language, SHORT),
        })}
        actions={
          <>
            {list.length > 0 && (
              <button type="button" onClick={() => setShopping(true)} className={`${pill.base} ${pill.surface} rounded-full`}>
                <ShoppingBasket className="w-4 h-4" aria-hidden="true" />
                {t('diet.shopping.title')}
              </button>
            )}
            <button type="button" onClick={() => planner.openForm()} className={`${pill.base} ${pill.surface} rounded-full`}>
              <Settings2 className="w-4 h-4" aria-hidden="true" />
              {t('planner.settings')}
            </button>
          </>
        }
      />
      {hasMeals && <DietCaution onAbout={() => setAbout(true)} />}

      {weeks.length > 1 && (
        <Choices
          as="strip" value={week.number}
          onChange={(n) => {
            setShown(n);
            setOpenDay(null);
          }}
          options={weeks.map((w) => ({ value: w.number, label: fill(t('planner.week'), { n: num(w.number) }) }))}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {over && <CheckInTile plan={planner} className="sm:col-span-2 lg:col-span-4" />}
        {nextDay ? (
          <Tile tone="coral" title={heading} className="sm:col-span-2">
            <Big className="!text-[1.75rem] sm:!text-[2.25rem]">{t(`planner.types.${dayTypeKey(nextDay.type)}`)}</Big>
            <Meta>{fill(t('planner.today.about'), { n: num(nextDay.exercises.length), time: formatDuration(nextDay.minutes, language) })}</Meta>
            <button type="button" onClick={() => setSession(nextDay.date)} className={`${pill.base} ${pill.primary} self-start mt-auto`}>
              <Play className="w-4 h-4" aria-hidden="true" />
              {t('planner.today.start')}
            </button>
          </Tile>
        ) : (
          <Tile tone="coral" title={t('planner.today.allDone')} className="sm:col-span-2">
            <p className="text-[15px]">{t('planner.today.allDoneText')}</p>
          </Tile>
        )}
        {food && (
          <Tile tone="teal" title={food.date === today ? t('diet.today.title') : formatLongDate(food.date, language)} className="sm:col-span-2">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <Big>{num(eatenKcal)}</Big>
              <Meta className="pb-1">/ {qty(food.kcal, 'kcal')}</Meta>
            </div>
            <Bar value={eatenKcal / food.kcal} color="currentColor" height={14} label={t('body.calories')} />
            <Meta className="mt-auto">{fill(t('diet.today.protein'), { a: qty(food.eaten?.protein ?? 0, 'g'), b: qty(food.protein, 'g') })}</Meta>
          </Tile>
        )}
        <Tile tone="indigo" title={t('planner.progress.title')}>
          <Big>{fill(t('planner.progress.of'), { a: num(doneCount), b: num(week.days.length) })}</Big>
          <Bar value={week.days.length ? doneCount / week.days.length : 0} color="currentColor" label={t('planner.progress.title')} />
          <Meta className="mt-auto">{fill(t('planner.progress.cardio'), { time: formatDuration(week.cardio.target, language) })}</Meta>
        </Tile>
        {mealWeek && (
          <Tile title={t('diet.need.title')}>
            <Big className="!text-[1.75rem]">{qty(mealWeek.energy.kcal, 'kcal')}</Big>
            <Meta>{fill(t('diet.need.uses'), { n: qty(mealWeek.energy.need, 'kcal') })}</Meta>
            {mealWeek.energy.training > 0 && <Meta className="mt-auto">{fill(t('diet.need.training'), { n: qty(mealWeek.energy.training, 'kcal') })}</Meta>}
          </Tile>
        )}
        <Tile title={t('planner.goalTile.title')} className={mealWeek ? 'sm:col-span-2' : ''}>
          <p className="font-heading text-xl font-extrabold leading-tight">{t(`planner.goals.${profile.goal}`)}</p>
          {profile.targetWeightKg && <Meta>{fill(t('planner.goalTile.toGo'), { a: units.weight(profile.weightKg), b: units.weight(profile.targetWeightKg) })}</Meta>}
          {reached ? <Meta>{t('planner.goalTile.reached')}</Meta> : weeksLeft > 0 && <Meta>{fill(t('planner.goalTile.weeksLeft'), { n: num(weeksLeft) })}</Meta>}
          <Meta className="mt-auto">{fill(t('planner.goalTile.protein'), { n: qty(plan.protein, 'g') })}</Meta>
        </Tile>
      </div>

      {(week.review || mealReview) && (
        <Card title={t('planner.review.title')} icon={Sparkles}>
          <div className={`grid gap-6 ${week.review && mealReview ? 'lg:grid-cols-2' : ''}`}>
            {[['subnav.fitness', week.review, WeekReview], ['planner.meals', mealReview, DietReview]].filter(([, review]) => review).map(([title, review, Review]) => (
              <section key={title} className="flex flex-col gap-2 min-w-0">
                <h3 className="text-sm font-semibold text-muted">{t(title)}</h3>
                <Review key={week.number} review={review} />
              </section>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 flex flex-col gap-3">
          <h2 className="text-lg font-bold text-primary">{t('planner.days')}</h2>
          {date !== today && shown === null && !dateDay && (
            <p className="text-sm text-secondary" role="status">{fill(t(hasMeals ? 'diet.noneOn' : 'planner.noneOn'), { day: formatLongDate(date, language) })}</p>
          )}
          {week.easyWeek && <p className="text-sm text-secondary">{t('planner.progress.easy')}</p>}
          <ul className="m-0 p-0 list-none flex flex-col gap-3">
            {days.map(({ date: when, workout, food: meals, mealWeek: from }) => (
              <DayCard
                key={when} date={when} workout={workout} food={meals} hasMeals={hasMeals} today={today}
                open={opened === when} onToggle={() => setOpenDay(opened === when ? '' : when)}
              >
                <DayParts
                  workout={workout && (
                    <DayWorkout
                      day={workout}
                      canChange={canChange}
                      canSwap={canChange && Boolean(user)}
                      onStart={() => setSession(when)}
                      onStatus={(status) => saveDay(workout, { status })}
                      onSwap={(line) => setSwap({ part: 'workout', week, date: when, line })}
                    />
                  )}
                  exercises={workout?.exercises.map((x) => name(x.name)).join(comma(language))}
                  meals={meals && (
                    <DayMeals
                      day={meals}
                      today={today}
                      canChange={from === diet.weeks.at(-1)}
                      canSwap={from === diet.weeks.at(-1) && Boolean(user)}
                      busy={busy}
                      onEat={(day, meal) => eat(from, day, meal)}
                      onSwap={(line) => setSwap({ part: 'diet', week: from, date: when, line })}
                    />
                  )}
                  mealNames={meals?.meals.map((m) => t(`diet.meals.${m.slot}`)).join(comma(language))}
                />
              </DayCard>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          {!hasMeals && (
            <Tile tone="teal" title={t(ill ? 'planner.form.noMeals' : 'planner.form.meals')}>
              <p className="text-[15px]">{t(ill ? 'diet.stop.text' : 'planner.form.mealsHint')}</p>
              {!ill && (
                <button type="button" onClick={() => planner.openForm(true)} className={`${pill.base} ${pill.primary} self-start`}>
                  <Salad className="w-4 h-4" aria-hidden="true" />
                  {t('diet.add')}
                </button>
              )}
            </Tile>
          )}
          {tips.length > 0 && <Tips title={t('subnav.fitness')} tips={tips} />}
          {foodTips && <Tips title={t('planner.meals')} tips={foodTips} />}
          <Card title={t('planner.muscles.title')} subtitle={t('planner.muscles.text')} icon={Dumbbell}>
            <ul className="m-0 p-0 list-none flex flex-col gap-3">
              {week.muscles.map(({ group, sets, target }) => (
                <li key={group} className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-primary">{t(`planner.areas.${group}`)}</span>
                    <span className="text-muted tabular-nums">{fill(t('planner.muscles.of'), { a: num(sets), b: num(target) })}</span>
                  </span>
                  <Bar value={target ? sets / target : 0} height={6} />
                </li>
              ))}
            </ul>
          </Card>
          {past.length > 0 && (
            <Card title={t('planner.history.title')}>
              <ul className="m-0 p-0 list-none flex flex-col gap-2 text-sm">
                {past.map((w) => (
                  <li key={w.number} className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-primary">{fill(t('planner.week'), { n: num(w.number - 1) })}</span>
                    <span className="text-muted text-end">
                      {[
                        fill(t('planner.progress.of'), { a: num(w.review.done), b: num(w.review.planned) }),
                        w.meals?.kcal && qty(w.meals.kcal, 'kcal'),
                        w.review.weightKg && units.weight(w.review.weightKg),
                      ].filter(Boolean).join(between(language))}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <PlanAbout />
      <Button variant="ghost" onClick={planner.end}>{t('planner.end')}</Button>

      <PlanDialogs plan={planner} />
      <SessionModal week={week} day={sessionDay} today={today} onClose={() => setSession(null)} onSave={saveDay} />
      <DietAbout isOpen={about} onClose={() => setAbout(false)} />
      <Modal isOpen={shopping} onClose={() => setShopping(false)} icon={ShoppingBasket} tone="teal" title={t('diet.shopping.title')} subtitle={t('diet.shopping.text')}>
        <div className="flex flex-col gap-5 pb-5">
          {list.map(({ group, foods }) => (
            <section key={group}>
              <h3 className="text-sm font-bold text-primary mb-2">{t(`diet.shopping.${group}`)}</h3>
              <ul className="m-0 p-0 list-none flex flex-col gap-1.5 text-sm">
                {foods.map((f) => (
                  <li key={f.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-secondary">{name(f.name)}</span>
                    <span className="font-semibold text-primary whitespace-nowrap">{amount(f.amount, f.unit)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Modal>
      <Modal
        isOpen={Boolean(swap)} onClose={() => setSwap(null)} icon={ArrowLeftRight} tone={swap?.part === 'diet' ? 'teal' : 'coral'}
        title={t(swap?.part === 'diet' ? 'diet.swap.title' : 'planner.swap.title')} subtitle={t(swap?.part === 'diet' ? 'diet.swap.text' : 'planner.swap.text')}
      >
        <ul data-untracked className="m-0 p-0 pb-5 list-none flex flex-col gap-1">
          {swap?.line.swaps.map((other) => (
            <li key={other.id}>
              <button type="button" disabled={busy} onClick={() => doSwap(other.id)} className="w-full flex items-center gap-3 p-2 rounded-lg text-start hover:bg-subtle cursor-pointer disabled:opacity-60">
                {swap.part === 'diet' ? <FoodThumb photo={other.photo} size="md" /> : <ExerciseThumb photo={other.photo} size="md" />}
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-primary">{name(other.name)}</span>
                  {swap.part === 'diet' && (
                    <span className="block text-[13px] text-muted">
                      {amount(other.amount, other.unit)}
                      {between(language)}
                      {qty(other.kcal, 'kcal')}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
};

export default Planner;
