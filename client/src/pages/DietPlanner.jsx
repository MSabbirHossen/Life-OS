import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Lightbulb, Salad, Settings2, ShoppingBasket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePlan } from '../hooks/usePlan';
import { useWeightUnit } from '../hooks/useWeightUnit';
import api from '../utils/api';
import { notifyGuestAction, showSuccessToast } from '../utils/alerts';
import { getFormattedDate } from '../utils/dateHelpers';
import { formatLongDate } from '../utils/hijri';
import { between, currentWeekOf, fill, weekWith } from '../utils/plannerView';
import { Bar, BentoHeader, Big, Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { FoodThumb } from '../components/FoodInfo';
import { Choices } from '../components/FormKit';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { LoadingScreen } from '../components/LoadingScreen';
import { Modal } from '../components/Modal';
import { DietAbout } from '../components/diet/DietAbout';
import { DietCaution } from '../components/diet/DietCaution';
import { DietDay } from '../components/diet/DietDay';
import { DietReview } from '../components/diet/DietReview';
import { CheckInTile, PlanDialogs } from '../components/planner/PlanDialogs';
import { shoppingList, useAmount } from '../components/diet/dietText';

const SHORT = { day: 'numeric', month: 'short' };

export const DietPlanner = ({ selectedDate }) => {
  const { user } = useAuth();
  const { t, language, num, qty, name } = useLanguage();
  const units = useWeightUnit();
  const amount = useAmount();
  const today = getFormattedDate();
  const date = selectedDate || today;

  const [shown, setShown] = useState(null); // number of the week picked from the list, or null for the chosen day's
  const [openDay, setOpenDay] = useState(null);
  const [about, setAbout] = useState(false);
  const [shopping, setShopping] = useState(false);
  const [swap, setSwap] = useState(null); // { day, line }
  const planner = usePlan('diet', (number) => {
    setShown(number);
    setOpenDay(null);
  });
  const { loading, failed, busy, load, send, change } = planner;

  // Another day brings its own week and meals.
  useEffect(() => {
    setShown(null);
    setOpenDay(null);
  }, [date]);

  const { plan, weeks, history } = planner.diet;
  const lastWeek = weeks.at(-1);
  const week = weeks.find((w) => w.number === shown) ?? weekWith(weeks, date) ?? currentWeekOf(weeks, today);
  // Only the newest week can be changed: the ones before it have been counted.
  const canChange = Boolean(week) && week === lastWeek;
  const dateDay = shown === null ? week?.days.find((d) => d.date === date) : null;
  const opened = openDay ?? dateDay?.date ?? null;

  const eat = async (day, meal) => {
    const eaten = !meal.eaten;
    if (user) {
      const saved = await send(() => api.put(`/diet-plan/weeks/${week._id}/days/${day.date}/meals/${meal.slot}`, { eaten, today }), true);
      if (saved && eaten) showSuccessToast(t('diet.day.saved'));
      return;
    }
    // A guest's ticks only change the page.
    const edit = (d) => {
      const meals = d.meals.map((m) => (m.slot === meal.slot ? { ...m, eaten } : m));
      const lines = meals.filter((m) => m.eaten).flatMap((m) => m.lines);
      const sum = (field) => Math.round(lines.reduce((all, l) => all + l[field], 0));
      return { ...d, meals, eaten: lines.length ? { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') } : null };
    };
    change((now) => ({ ...now, weeks: now.weeks.map((w) => ({ ...w, days: w.days.map((d) => (d.date === day.date ? edit(d) : d)) })) }));
    notifyGuestAction();
  };

  const doSwap = async (toId) => {
    const saved = await send(() => api.put(`/diet-plan/weeks/${week._id}/days/${swap.day.date}/swap`, { slot: swap.line.slot, toId }), true);
    if (saved) setSwap(null);
  };

  if (loading) return <LoadingScreen fullScreen={false} size="md" />;

  // With workouts already planned, only the food is left to ask.
  const training = Boolean(planner.workout.plan);
  const ill = training && planner.answers?.medical === true;

  if (!plan) {
    return (
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <BentoHeader title={t('diet.title')} subtitle={t('diet.noPlanSubtitle')} />
        <DietCaution onAbout={() => setAbout(true)} />
        {failed ? (
          <LoadErrorNotice onRetry={load} />
        ) : ill ? (
          <Tile title={t('diet.stop.title')}>
            <p className="text-[15px]" role="status">{t('diet.stop.text')}</p>
          </Tile>
        ) : (
          <Tile tone="teal" title={t('diet.intro.title')}>
            <ol className="m-0 p-0 list-none grid gap-4 sm:grid-cols-3">
              {['one', 'two', 'three'].map((key, i) => (
                <li key={key} className="flex sm:flex-col gap-3">
                  <Big>{num(i + 1)}</Big>
                  <span className="text-[15px]">{t(`diet.intro.${key}`)}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => planner.openForm(true)} className={`${pill.base} ${pill.primary} self-start mt-2`}>
              <Salad className="w-4 h-4" aria-hidden="true" />
              {t(training ? 'diet.add' : 'planner.make')}
            </button>
          </Tile>
        )}
        <DietAbout isOpen={about} onClose={() => setAbout(false)} />
        <PlanDialogs plan={planner} />
      </div>
    );
  }

  const { profile } = plan;
  const over = canChange && planner.due;
  const focus = dateDay ?? week.days.find((d) => d.date === today) ?? week.days[0];
  const eatenKcal = focus.eaten?.kcal ?? 0;
  const tips = [fill(t('diet.tips.water'), { n: num(week.water) }), ...week.tips.map((tip) => t(`diet.tips.${tip}`)), t('diet.tips.recipes')];
  const list = shoppingList(week.days);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {failed && <LoadErrorNotice onRetry={load} />}
      <BentoHeader
        title={t('diet.title')}
        subtitle={fill(t('planner.weekDates'), {
          n: num(week.number), a: formatLongDate(week.startDate, language, SHORT), b: formatLongDate(week.endDate, language, SHORT),
        })}
        actions={
          <>
            <button type="button" onClick={() => setShopping(true)} className={`${pill.base} ${pill.surface} rounded-full`}>
              <ShoppingBasket className="w-4 h-4" aria-hidden="true" />
              {t('diet.shopping.title')}
            </button>
            <button type="button" onClick={() => planner.openForm()} className={`${pill.base} ${pill.surface} rounded-full`}>
              <Settings2 className="w-4 h-4" aria-hidden="true" />
              {t('planner.settings')}
            </button>
          </>
        }
      />
      <DietCaution onAbout={() => setAbout(true)} />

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
        <Tile tone="indigo" title={focus.date === today ? t('diet.today.title') : formatLongDate(focus.date, language)} className="sm:col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big>{num(eatenKcal)}</Big>
            <Meta className="pb-1">/ {qty(focus.kcal, 'kcal')}</Meta>
          </div>
          <Bar value={eatenKcal / focus.kcal} color="currentColor" height={14} label={t('body.calories')} />
          <Meta className="mt-auto">{fill(t('diet.today.protein'), { a: qty(focus.eaten?.protein ?? 0, 'g'), b: qty(focus.protein, 'g') })}</Meta>
        </Tile>
        <Tile title={t('diet.need.title')}>
          <Big className="!text-[1.75rem]">{qty(week.energy.kcal, 'kcal')}</Big>
          <Meta>{fill(t('diet.need.uses'), { n: qty(week.energy.need, 'kcal') })}</Meta>
          {week.energy.training > 0 && <Meta className="mt-auto">{fill(t('diet.need.training'), { n: qty(week.energy.training, 'kcal') })}</Meta>}
        </Tile>
        <Tile tone="teal" title={t('planner.goalTile.title')}>
          <p className="font-heading text-xl font-extrabold leading-tight">{t(`planner.goals.${planner.workout.plan?.profile.goal ?? profile.purpose ?? 'fitness'}`)}</p>
          {profile.targetWeightKg && <Meta>{fill(t('planner.goalTile.toGo'), { a: units.weight(profile.weightKg), b: units.weight(profile.targetWeightKg) })}</Meta>}
          {plan.weeksLeft > 0 && <Meta>{fill(t('planner.goalTile.weeksLeft'), { n: num(plan.weeksLeft) })}</Meta>}
          <Meta className="mt-auto">{t(`diet.styles.${profile.style}`)}</Meta>
        </Tile>
      </div>

      <DietReview key={week.number} review={week.review} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 flex flex-col gap-3">
          <h2 className="text-lg font-bold text-primary">{t('planner.days')}</h2>
          {date !== today && shown === null && !dateDay && (
            <p className="text-sm text-secondary" role="status">{fill(t('diet.noneOn'), { day: formatLongDate(date, language) })}</p>
          )}
          <ul className="m-0 p-0 list-none flex flex-col gap-3">
            {week.days.map((day) => (
              <DietDay
                key={day.date}
                day={day}
                today={today}
                open={opened === day.date}
                onToggle={() => setOpenDay(opened === day.date ? '' : day.date)}
                canChange={canChange}
                canSwap={canChange && Boolean(user)}
                busy={busy}
                onEat={eat}
                onSwap={(d, line) => setSwap({ day: d, line })}
              />
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          <Tile tone="indigo">
            {tips.map((tip) => (
              <p key={tip} className="flex gap-2.5 text-sm">
                <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{tip}</span>
              </p>
            ))}
          </Tile>
          {history.some((w) => w.review) && (
            <Card title={t('planner.history.title')}>
              <ul className="m-0 p-0 list-none flex flex-col gap-2 text-sm">
                {/* The look back on a week is kept with the week after it. */}
                {history.filter((w) => w.review).map((w) => (
                  <li key={w.number} className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-primary">{fill(t('planner.week'), { n: num(w.number - 1) })}</span>
                    <span className="text-muted">
                      {w.review.kcal === null ? t('diet.review.noFood') : qty(w.review.kcal, 'kcal')}
                      {w.review.weightKg ? `${between(language)}${units.weight(w.review.weightKg)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <DietAbout isOpen={about} onClose={() => setAbout(false)} />
      <Button variant="ghost" onClick={planner.end}>{t('planner.end')}</Button>

      <PlanDialogs plan={planner} />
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
      <Modal isOpen={Boolean(swap)} onClose={() => setSwap(null)} icon={ArrowLeftRight} tone="teal" title={t('diet.swap.title')} subtitle={t('diet.swap.text')}>
        <ul data-untracked className="m-0 p-0 pb-5 list-none flex flex-col gap-1">
          {swap?.line.swaps.map((other) => (
            <li key={other.id}>
              <button type="button" disabled={busy} onClick={() => doSwap(other.id)} className="w-full flex items-center gap-3 p-2 rounded-lg text-start hover:bg-subtle cursor-pointer disabled:opacity-60">
                <FoodThumb photo={other.photo} size="md" />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-primary">{name(other.name)}</span>
                  <span className="block text-[13px] text-muted">
                    {amount(other.amount, other.unit)}
                    {between(language)}
                    {qty(other.kcal, 'kcal')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
};

export default DietPlanner;
