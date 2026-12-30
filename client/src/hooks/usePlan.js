import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSyncRefresh } from './useSyncRefresh';
import api from '../utils/api';
import { notifyError, notifyGuestAction, showConfirmDialog, showSuccessToast } from '../utils/alerts';
import { getSavedMacroSettings } from '../utils/calorieCalculator';
import { getFormattedDate } from '../utils/dateHelpers';
import { isPlanDue } from '../utils/plannerView';

const NONE = { plan: null, weeks: [], history: [] };
const EMPTY = { workout: NONE, diet: NONE, answers: null };

// A guest's plan is not saved. It is kept while the app is open, so the other page needs no new answers.
let guestPlan = EMPTY;

// A guest's answers to the calorie calculator are on this device.
const guestBody = () => {
  const { gender, age, weightKg, heightCm } = getSavedMacroSettings()?.bodyProfile || {};
  return { sex: age ? gender : null, age: age || null, weightKg: Number(weightKg) || null, heightCm: Number(heightCm) || null };
};

/**
 * The workouts and the meals, made from one set of answers. `part` is the page's own half: 'workout' or 'diet'.
 * `onNewWeeks` is called when the weeks were made again.
 */
export const usePlan = (part, onNewWeeks) => {
  const { user, refreshUser } = useAuth();
  const userId = user?._id;
  const { t } = useLanguage();
  const today = getFormattedDate();
  const [all, setAll] = useState(() => (userId ? EMPTY : guestPlan));
  const [known, setKnown] = useState(guestBody); // The body as saved before, to fill in the form.
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null); // null, or { meals } when it is open
  const [checkIn, setCheckIn] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    try {
      const [plan, body] = await Promise.all([api.get('/plan'), api.get('/body')]);
      setAll(plan.data);
      setKnown(body.data);
      setFailed(false);
    } catch (err) {
      console.error('Failed to load the plan', err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);
  useSyncRefresh(load);

  const show = (change) =>
    setAll((now) => {
      const next = change(now);
      if (!userId) guestPlan = next;
      return next;
    });

  // Sends a change and shows what comes back: the whole plan, or this page's half. Returns it, or null when it failed.
  const send = async (request, half = false) => {
    setBusy(true);
    try {
      const { data } = await request();
      show((now) => (half ? { ...now, [part]: data } : data));
      return data;
    } catch (err) {
      console.error('Failed to change the plan', err);
      notifyError(err, t('toast.saveFailed'));
      return null;
    } finally {
      setBusy(false);
    }
  };
  // The calorie goal of the account follows the meals, the body details follow the answers.
  const refresh = () => {
    if (!user) return;
    refreshUser();
    load();
  };

  const save = async (answers) => {
    const request = !user
      ? () => api.post('/plan/preview', { answers, today })
      : all.workout.plan
        ? () => api.put('/plan', { answers, today })
        : () => api.post('/plan', { answers, today });
    const saved = await send(request);
    if (!saved) return;
    setForm(null);
    onNewWeeks(null);
    refresh();
    if (!user) notifyGuestAction();
    else if (saved.from) showSuccessToast(t(saved.from === 'now' ? 'planner.settingsNow' : 'planner.settingsNext'));
  };

  const planNext = async (given) => {
    const weeks = { workout: all.workout.weeks.at(-1)?.number, diet: all.diet.weeks.at(-1)?.number };
    const saved = await send(() => api.post('/plan/next', { weeks, checkIn: given, today }));
    if (!saved) return;
    setCheckIn(false);
    onNewWeeks(saved[part].weeks.at(-1)?.number ?? null);
    refresh();
    if (!saved.stopped) showSuccessToast(t('planner.checkIn.ready'));
  };

  const end = async () => {
    const text = t(all.diet.plan ? 'planner.endBoth' : 'planner.endText');
    const sure = await showConfirmDialog({ title: t('planner.endTitle'), text, confirmButtonText: t('planner.end') });
    if (!sure) return;
    if (!user) show(() => EMPTY);
    else if (await send(() => api.delete('/plan'))) refresh();
  };

  return {
    ...all, known, loading, failed, busy, load, send, save, planNext, end,
    /** Changes this page's half without saving it: what a guest ticks. */
    change: (edit) => show((now) => ({ ...now, [part]: edit(now[part]) })),
    due: Boolean(user) && isPlanDue(all, today),
    form, openForm: (meals) => setForm({ meals }), closeForm: () => setForm(null),
    checkIn, setCheckIn,
  };
};
