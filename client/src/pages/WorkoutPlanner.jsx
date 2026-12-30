import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, CalendarCheck, Dumbbell, Lightbulb, Play, Settings2, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { useWeightUnit } from '../hooks/useWeightUnit';
import api from '../utils/api';
import { notifyError, notifyGuestAction, showConfirmDialog, showSuccessToast } from '../utils/alerts';
import { getSavedMacroSettings } from '../utils/calorieCalculator';
import { getFormattedDate } from '../utils/dateHelpers';
import { formatDuration, formatLongDate } from '../utils/hijri';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { between, currentWeekOf, dayTypeKey, fill, isWeekOver, nextDayOf, weekWith } from '../utils/plannerView';
import { Bar, BentoHeader, Big, Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ExerciseThumb } from '../components/ExerciseInfo';
import { Choices } from '../components/FormKit';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { LoadingScreen } from '../components/LoadingScreen';
import { Modal } from '../components/Modal';
import { CheckInModal } from '../components/planner/CheckInModal';
import { DayCard } from '../components/planner/DayCard';
import { PlanAbout } from '../components/planner/PlanAbout';
import { PlanForm } from '../components/planner/PlanForm';
import { SessionModal } from '../components/planner/SessionModal';
import { WeekReview } from '../components/planner/WeekReview';

const EMPTY = { plan: null, weeks: [], history: [] };
const SHORT = { day: 'numeric', month: 'short' };

// A guest's answers to the calorie calculator are on this device.
const guestBody = () => {
  const { gender, age, weightKg, heightCm } = getSavedMacroSettings()?.bodyProfile || {};
  return { sex: age ? gender : null, age: age || null, weightKg: Number(weightKg) || null, heightCm: Number(heightCm) || null };
};

export const WorkoutPlanner = ({ selectedDate }) => {
  const { user } = useAuth();
  const { t, language, num, qty, name } = useLanguage();
  const units = useWeightUnit();
  const today = getFormattedDate();
  const date = selectedDate || today;

  const [data, setData] = useState(EMPTY);
  const [known, setKnown] = useState(guestBody); // The body as saved before, to fill in the form.
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(null); // number of the week picked from the list, or null for the chosen day's
  const [openDay, setOpenDay] = useState(null);
  const [form, setForm] = useState(false);
  const [checkIn, setCheckIn] = useState(false);
  const [session, setSession] = useState(null); // date of the day being written down
  const [swap, setSwap] = useState(null); // { day, line }
  const [swapping, setSwapping] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const [plan, body] = await Promise.all([api.get('/workout-plan'), api.get('/body')]);
      setData(plan.data);
      setKnown(body.data);
      setFailed(false);
    } catch (err) {
      console.error('Failed to load the workout plan', err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [user]);
  useEffect(() => {
    load();
  }, [load]);
  useSyncRefresh(load);

  // Another day brings its own week and workout.
  useEffect(() => {
    setShown(null);
    setOpenDay(null);
  }, [date]);

  const { plan, weeks, history } = data;
  const lastWeek = weeks.at(-1);
  const week = weeks.find((w) => w.number === shown) ?? weekWith(weeks, date) ?? currentWeekOf(weeks, today);
  // Only the newest week can be changed: the ones before it have been counted.
  const canChange = Boolean(week) && week === lastWeek;
  const nextDay = week && canChange ? nextDayOf(week, today) : null;
  const dateDay = shown === null ? week?.days.find((d) => d.date === date) : null;
  const opened = openDay ?? dateDay?.date ?? (date === today || shown !== null ? nextDay?.date : null);
  const sessionDay = week?.days.find((d) => d.date === session) ?? null;

  // Sends a change and shows the plan that comes back. Returns whether it worked.
  const send = async (request) => {
    try {
      const res = await request();
      setData(res.data);
      return res.data;
    } catch (err) {
      console.error('Failed to change the workout plan', err);
      notifyError(err, t('toast.saveFailed'));
      return null;
    }
  };

  const savePlan = async (profile) => {
    const request = !user
      ? () => api.post('/workout-plan/preview', { profile, today })
      : plan
        ? () => api.put('/workout-plan/settings', { profile, today })
        : () => api.post('/workout-plan', { profile, today });
    const saved = await send(request);
    if (!saved) return;
    setForm(false);
    setShown(null);
    setOpenDay(null);
    if (!user) notifyGuestAction();
    else if (saved.from) showSuccessToast(t(saved.from === 'now' ? 'planner.settingsNow' : 'planner.settingsNext'));
  };

  // A guest's ticks only change the page.
  const guestDay = (day, { status, results }) => {
    const change = (d) => ({
      ...d,
      status,
      exercises: d.exercises.map(({ result: _before, ...line }) => (status === 'done' ? { ...line, result: results[line.slot] } : line)),
    });
    setData((now) => ({ ...now, weeks: now.weeks.map((w) => ({ ...w, days: w.days.map((d) => (d.date === day.date ? change(d) : d)) })) }));
    notifyGuestAction();
    return true;
  };
  const saveDay = async (day, body) => {
    const saved = user
      ? await send(() => api.put(`/workout-plan/weeks/${week._id}/days/${day.date}`, { ...body, today }))
      : guestDay(day, body);
    if (saved) setSession(null);
    if (saved && user) notifyStreakUpdate();
    if (saved && user && body.status === 'done') showSuccessToast(t('planner.log.saved'));
    return Boolean(saved);
  };

  const planNext = async (answers) => {
    const saved = await send(() => api.post('/workout-plan/next', { week: lastWeek.number, checkIn: answers, today }));
    if (!saved) return;
    setCheckIn(false);
    setShown(saved.weeks.at(-1).number);
    setOpenDay(null);
    showSuccessToast(t('planner.checkIn.ready'));
  };

  const doSwap = async (toId) => {
    if (swapping) return;
    setSwapping(true);
    const saved = await send(() => api.put(`/workout-plan/weeks/${week._id}/days/${swap.day.date}/swap`, { slot: swap.line.slot, toId }));
    setSwapping(false);
    if (saved) setSwap(null);
  };

  const endPlan = async () => {
    const sure = await showConfirmDialog({ title: t('planner.endTitle'), text: t('planner.endText'), confirmButtonText: t('planner.end') });
    if (!sure) return;
    if (user) await send(() => api.delete('/workout-plan'));
    else setData(EMPTY);
  };

  if (loading) return <LoadingScreen fullScreen={false} size="md" />;

  const planForm = <PlanForm isOpen={form} onClose={() => setForm(false)} profile={plan?.profile} known={known} onSave={savePlan} />;

  if (!plan) {
    return (
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <BentoHeader title={t('planner.title')} subtitle={t('planner.noPlanSubtitle')} />
        {failed ? (
          <LoadErrorNotice onRetry={load} />
        ) : (
          <Tile tone="coral" title={t('planner.intro.title')}>
            <ol className="m-0 p-0 list-none grid gap-4 sm:grid-cols-3">
              {['one', 'two', 'three'].map((key, i) => (
                <li key={key} className="flex sm:flex-col gap-3">
                  <Big>{num(i + 1)}</Big>
                  <span className="text-[15px]">{t(`planner.intro.${key}`)}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setForm(true)} className={`${pill.base} ${pill.primary} self-start mt-2`}>
              <Target className="w-4 h-4" aria-hidden="true" />
              {t('planner.make')}
            </button>
          </Tile>
        )}
        <PlanAbout />
        {planForm}
      </div>
    );
  }

  const { profile } = plan;
  const doneCount = week.days.filter((d) => d.status === 'done').length;
  const over = user && canChange && isWeekOver(week, today);
  const heading = !nextDay
    ? ''
    : nextDay.date === today
      ? t('planner.today.title')
      : fill(t(nextDay.date > today ? 'planner.today.nextTitle' : 'planner.today.missedTitle'), { day: formatLongDate(nextDay.date, language, { weekday: 'long' }) });
  const reached = week.review?.notes.some((n) => n.code === 'reached');
  const weeksLeft = lastWeek.review?.weeksLeft ?? plan.weeksLeft;
  const tips = [
    ...week.tips.map((tip) => t(`planner.tips.${tip}`)),
    week.cardio.walk > 0 && fill(t('planner.tips.walk'), { time: formatDuration(week.cardio.walk, language) }),
    profile.healthCondition && t('planner.form.healthNote'),
  ].filter(Boolean);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {failed && <LoadErrorNotice onRetry={load} />}
      <BentoHeader
        title={t('planner.title')}
        subtitle={fill(t('planner.weekDates'), {
          n: num(week.number), a: formatLongDate(week.startDate, language, SHORT), b: formatLongDate(week.endDate, language, SHORT),
        })}
        actions={
          <button type="button" onClick={() => setForm(true)} className={`${pill.base} ${pill.surface} rounded-full`}>
            <Settings2 className="w-4 h-4" aria-hidden="true" />
            {t('planner.settings')}
          </button>
        }
      />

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
        {over ? (
          <Tile tone="coral" title={t('planner.checkIn.tile')} className="sm:col-span-2">
            <p className="text-[15px]">{t('planner.checkIn.tileText')}</p>
            <button type="button" onClick={() => setCheckIn(true)} className={`${pill.base} ${pill.primary} self-start mt-auto`}>
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              {t('planner.checkIn.button')}
            </button>
          </Tile>
        ) : nextDay ? (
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
        <Tile tone="indigo" title={t('planner.progress.title')}>
          <Big>{fill(t('planner.progress.of'), { a: num(doneCount), b: num(week.days.length) })}</Big>
          <Bar value={doneCount / week.days.length} color="currentColor" label={t('planner.progress.title')} />
          <Meta className="mt-auto">{fill(t('planner.progress.cardio'), { time: formatDuration(week.cardio.target, language) })}</Meta>
        </Tile>
        <Tile tone="teal" title={t('planner.goalTile.title')}>
          <p className="font-heading text-xl font-extrabold leading-tight">{t(`planner.goals.${profile.goal}`)}</p>
          {profile.targetWeightKg && <Meta>{fill(t('planner.goalTile.toGo'), { a: units.weight(profile.weightKg), b: units.weight(profile.targetWeightKg) })}</Meta>}
          {reached ? <Meta>{t('planner.goalTile.reached')}</Meta> : weeksLeft > 0 && <Meta>{fill(t('planner.goalTile.weeksLeft'), { n: num(weeksLeft) })}</Meta>}
          <Meta className="mt-auto">{fill(t('planner.goalTile.protein'), { n: qty(plan.protein, 'g') })}</Meta>
        </Tile>
      </div>

      <WeekReview key={week.number} review={week.review} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 flex flex-col gap-3">
          <h2 className="text-lg font-bold text-primary">{t('planner.days')}</h2>
          {date !== today && shown === null && !dateDay && (
            <p className="text-sm text-secondary" role="status">{fill(t('planner.noneOn'), { day: formatLongDate(date, language) })}</p>
          )}
          {week.easyWeek && <p className="text-sm text-secondary">{t('planner.progress.easy')}</p>}
          <ul className="m-0 p-0 list-none flex flex-col gap-3">
            {week.days.map((day) => (
              <DayCard
                key={day.date}
                day={day}
                today={today}
                open={opened === day.date}
                onToggle={() => setOpenDay(opened === day.date ? '' : day.date)}
                canChange={canChange}
                canSwap={canChange && Boolean(user)}
                onStart={() => setSession(day.date)}
                onStatus={(status) => saveDay(day, { status })}
                onSwap={(line) => setSwap({ day, line })}
              />
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          {tips.length > 0 && (
            <Tile tone="indigo">
              {tips.map((tip) => (
                <p key={tip} className="flex gap-2.5 text-sm">
                  <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{tip}</span>
                </p>
              ))}
            </Tile>
          )}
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
          {history.length > 1 && (
            <Card title={t('planner.history.title')}>
              <ul className="m-0 p-0 list-none flex flex-col gap-2 text-sm">
                {/* The look back on a week is kept with the week after it. */}
                {history.slice(1).map((w) => (
                  <li key={w.number} className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-primary">{fill(t('planner.week'), { n: num(w.number - 1) })}</span>
                    <span className="text-muted">
                      {fill(t('planner.progress.of'), { a: num(w.review.done), b: num(w.review.planned) })}
                      {w.review.weightKg ? `${between(language)}${units.weight(w.review.weightKg)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <PlanAbout />
      <Button variant="ghost" onClick={endPlan}>{t('planner.end')}</Button>

      {planForm}
      <CheckInModal isOpen={checkIn} onClose={() => setCheckIn(false)} onSave={planNext} />
      <SessionModal week={week} day={sessionDay} today={today} onClose={() => setSession(null)} onSave={saveDay} />
      <Modal isOpen={Boolean(swap)} onClose={() => setSwap(null)} icon={ArrowLeftRight} tone="coral" title={t('planner.swap.title')} subtitle={t('planner.swap.text')}>
        <ul data-untracked className="m-0 p-0 pb-5 list-none flex flex-col gap-1">
          {swap?.line.swaps.map((other) => (
            <li key={other.id}>
              <button type="button" disabled={swapping} onClick={() => doSwap(other.id)} className="w-full flex items-center gap-3 p-2 rounded-lg text-start hover:bg-subtle cursor-pointer disabled:opacity-60">
                <ExerciseThumb photo={other.photo} size="md" />
                <span className="text-[15px] font-bold text-primary">{name(other.name)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
};

export default WorkoutPlanner;
