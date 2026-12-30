import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, FormError, NumberField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { LoadingScreen } from '../components/LoadingScreen';
import { HabitWeek } from '../components/habits/HabitWeek';
import { HabitCard } from '../components/habits/HabitCard';
import { HabitActivity } from '../components/habits/HabitActivity';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { serverMessage } from '../i18n/serverMessages';
import { localeOf } from '../utils/locale';
import { AUTO_PRAYERS, AUTO_TIMED, AUTO_TRACKERS, categoryOf, DAY_CODES, groupHabits, HABIT_CATEGORIES, isDone, readAutoFrom, weekProgress } from '../utils/habits';

// 4 January 2026 was a Sunday.
const DAYS_OF_WEEK = DAY_CODES.map((id, i) => ({ id, date: new Date(2026, 0, 4 + i) }));
const DAY_PRESETS = [
  { value: 'weekdays', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'] },
  { value: 'weekends', days: ['Fri', 'Sat'] },
  { value: 'sunTueThu', days: ['Sun', 'Tue', 'Thu'] },
  { value: 'monWedSat', days: ['Mon', 'Wed', 'Sat'] },
];
const sameDays = (a, b) => a.length === b.length && a.every((d) => b.includes(d));

export const HabitsTracker = ({ selectedDate, setSelectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();

  const [habits, setHabits] = useState(() => getLocalCache(`/habits?date=${activeDate}`)?.data || []);
  const [heatmap, setHeatmap] = useState(() => getLocalCache(`/habits/heatmap?weeks=53`)?.data?.heatmap || []);
  const [loading, setLoading] = useState(() => !getLocalCache(`/habits?date=${activeDate}`));
  const [selectedTimeframe, setSelectedTimeframe] = useState('past_year');
  const [serverLifetimeStats, setServerLifetimeStats] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState(null);

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Project / Work');
  const [targetFrequency, setTargetFrequency] = useState('daily');
  const [customDays, setCustomDays] = useState(['Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
  const [description, setDescription] = useState('');
  const [autoFrom, setAutoFrom] = useState('');
  const [autoMinutes, setAutoMinutes] = useState('');
  const [createError, setCreateError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const handleToggleDay = (dayId) => {
    setCreateError('');
    setCustomDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]
    );
  };

  const { tracker: autoTracker, prayer: autoPrayer } = readAutoFrom(autoFrom);
  const handleAutoTracker = (tracker) => {
    if (tracker === autoTracker) return;
    // The habit's own name often says which prayer it is.
    const named = AUTO_PRAYERS.find((p) => name.toLowerCase().includes(p.toLowerCase()));
    setAutoFrom(tracker === 'salah' && named ? `salah:${named}` : tracker);
    setAutoMinutes(tracker === 'sleep' ? 420 : '');
  };

  const [loadError, setLoadError] = useState(false);

  // The day the ticks on screen belong to. Until a newly chosen day has
  // loaded, the lists are dimmed and can't be ticked.
  const [shownDate, setShownDate] = useState(activeDate);
  const latest = useRef(activeDate);

  const fetchData = useCallback(async (showLoading = true) => {
    latest.current = activeDate;
    const hasCache = getLocalCache(`/habits?date=${activeDate}`);
    if (showLoading && !hasCache) setLoading(true);

    try {
      const heatmapParams =
        selectedTimeframe === 'past_year'
          ? '?weeks=53'
          : selectedTimeframe === 'lifetime'
          ? '?weeks=104'
          : `?year=${selectedTimeframe}`;

      const [habitsRes, heatmapRes] = await Promise.all([
        api.get(`/habits?date=${activeDate}`),
        api.get(`/habits/heatmap${heatmapParams}`),
      ]);

      if (latest.current !== activeDate) return;

      const habitsList = Array.isArray(habitsRes.data) ? habitsRes.data : [];
      const heatmapList = Array.isArray(heatmapRes.data?.heatmap)
        ? heatmapRes.data.heatmap
        : Array.isArray(heatmapRes.data)
        ? heatmapRes.data
        : [];

      setLocalCache(`/habits?date=${activeDate}`, habitsList);
      setLocalCache(`/habits/heatmap${heatmapParams}`, heatmapRes.data);

      setHabits(habitsList);
      setHeatmap(heatmapList);
      if (heatmapRes.data?.lifetimeStats) {
        setServerLifetimeStats(heatmapRes.data.lifetimeStats);
      }
      setLoadError(false);
    } catch (err) {
      console.error('Failed to fetch habits data', err);
      if (latest.current !== activeDate) return;
      setLoadError(isLoadFailure(err));
      // Guests keep their habits on this page only, so work out the day's ticks here.
      if (!user) {
        setHabits((prev) => prev.map((h) => {
          const did = (h.doneThisWeek || []).includes(activeDate);
          return { ...h, completedToday: did, isCompletedToday: did };
        }));
      }
    } finally {
      if (latest.current === activeDate) {
        setLoading(false);
        setShownDate(activeDate);
      }
    }
  }, [activeDate, selectedTimeframe, user]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);
  useSyncRefresh(() => fetchData(false), activeDate);

  // Instant 0ms Optimistic Habit Toggle
  const handleToggleHabit = async (targetHabit) => {
    const habitId = targetHabit._id;
    const isNowDone = !isDone(targetHabit);

    // Optimistically update local state immediately
    setHabits((prev) =>
      prev.map((h) => {
        if (h._id === habitId) {
          const currentStreak = h.streak || h.currentStreak || 0;
          const newStreak = isNowDone ? currentStreak + 1 : Math.max(0, currentStreak - 1);
          return {
            ...h,
            completedToday: isNowDone,
            isCompletedToday: isNowDone,
            streak: newStreak,
            currentStreak: newStreak,
            daysSinceLastCompleted: isNowDone ? 0 : (h.daysSinceLastCompleted || 1),
            lastCompletedDate: isNowDone ? activeDate : h.lastCompletedDate,
            doneThisWeek: isNowDone
              ? [...(h.doneThisWeek || []), activeDate]
              : (h.doneThisWeek || []).filter((d) => d !== activeDate),
          };
        }
        return h;
      })
    );

    // Optimistically update heatmap today
    setHeatmap((prev) =>
      prev.map((d) => {
        if (d.date === activeDate) {
          const newCount = Math.max(0, (d.count || 0) + (isNowDone ? 1 : -1));
          return { ...d, count: newCount };
        }
        return d;
      })
    );

    if (!user) {
      notifyStreakUpdate();
      notifyGuestAction();
      return;
    }

    try {
      await api.post(`/habits/${habitId}/toggle`, { date: activeDate });
      notifyStreakUpdate();
      showSuccessToast(t(isNowDone ? 'toast.habitDone' : 'toast.habitNotDone'), targetHabit.name);
      fetchData(false);
    } catch (err) {
      console.error('Failed to toggle habit', err);
      notifyError(err, t('toast.saveFailed'));
      fetchData(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingHabitId(null);
    setName('');
    setDescription('');
    setCategory('Project / Work');
    setTargetFrequency('daily');
    setCustomDays(['Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
    setAutoFrom('');
    setAutoMinutes('');
    setCreateError('');
    setIsModalOpen(true);
  };

  const handleEditHabit = (habit) => {
    setEditingHabitId(habit._id);
    setName(habit.name || '');
    setDescription(habit.description || '');
    setCategory(categoryOf(habit));
    setTargetFrequency((habit.targetFrequency || 'daily').toLowerCase());
    setCustomDays(
      Array.isArray(habit.customDays) && habit.customDays.length > 0
        ? habit.customDays
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu']
    );
    setAutoFrom(habit.autoFrom || '');
    setAutoMinutes(habit.autoMinutes || '');
    setCreateError('');
    setIsModalOpen(true);
  };

  const handleCreateHabit = async () => {
    if (!name.trim()) return;

    if (targetFrequency === 'custom' && (!customDays || customDays.length === 0)) {
      setCreateError(t('form.chooseADay'));
      return;
    }

    const auto = { autoFrom, autoMinutes: AUTO_TIMED.includes(autoFrom) ? Number(autoMinutes) || 0 : 0 };

    if (!user) {
      const mockHabit = {
        _id: editingHabitId || `guest-habit-${Date.now()}`,
        name: name.trim(),
        category,
        targetFrequency,
        customDays: targetFrequency === 'custom' ? customDays : [],
        description: description.trim(),
        ...auto,
      };
      if (editingHabitId) {
        setHabits((prev) => prev.map((h) => (h._id === editingHabitId ? { ...h, ...mockHabit } : h)));
        notifyGuestAction();
      } else {
        setHabits((prev) => [{ ...mockHabit, completedToday: false, streak: 0, createdAt: new Date().toISOString() }, ...prev]);
        notifyGuestAction();
      }
      setIsModalOpen(false);
      setEditingHabitId(null);
      setName('');
      setDescription('');
      return;
    }

    setCreateError('');
    try {
      const payload = {
        name: name.trim(),
        category,
        targetFrequency,
        customDays: targetFrequency === 'custom' ? customDays : [],
        description: description.trim(),
        ...auto,
      };

      if (editingHabitId) {
        const res = await api.put(`/habits/${editingHabitId}`, payload);
        setIsModalOpen(false);
        setEditingHabitId(null);
        setName('');
        setDescription('');
        if (res.data) {
          setHabits((prev) =>
            prev.map((h) => (h._id === editingHabitId ? { ...h, ...res.data } : h))
          );
        }
        notifyUpdated('Habit');
      } else {
        const res = await api.post('/habits', payload);
        setIsModalOpen(false);
        setName('');
        setDescription('');
        if (res.data) {
          setHabits((prev) => [...prev, { ...res.data, completedToday: false, streak: 0 }]);
        }
        notifyCreated('Habit');
      }
      fetchData(false);
    } catch (err) {
      console.error('Failed to save habit', err);
      setCreateError(serverMessage(language, err.response?.data?.message) || t('toast.saveFailed'));
    }
  };

  const handleDeleteHabit = async (targetId) => {
    const isConfirmed = await confirmDelete('habit', habits.find((h) => h._id === targetId)?.name);
    if (!isConfirmed) return;
    setIsModalOpen(false);

    // Optimistically remove from list
    setHabits((prev) => prev.filter((h) => h._id !== targetId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/habits/${targetId}`);
      notifyDeleted('Habit');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete habit', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };

  // What is due, done and off today. A category narrows the lists below, never
  // the counts for the day.
  const { todo, done, later } = useMemo(() => groupHabits(habits, activeDate), [habits, activeDate]);
  const week = useMemo(() => weekProgress(habits, activeDate), [habits, activeDate]);
  const usedCategories = HABIT_CATEGORIES.filter((c) => habits.some((h) => categoryOf(h) === c));
  const shownCategory = usedCategories.includes(selectedCategory) ? selectedCategory : 'all';
  const groups = [
    { id: 'todo', title: t('habits.toDo'), list: todo },
    { id: 'done', title: t('habits.doneGroup'), list: done },
    { id: 'later', title: activeDate === getFormattedDate() ? t('habits.laterGroup') : t('habits.offGroup'), list: later },
  ]
    .map((g) => ({ ...g, list: shownCategory === 'all' ? g.list : g.list.filter((h) => categoryOf(h) === shownCategory) }))
    .filter((g) => g.list.length > 0);

  const isToday = activeDate === getFormattedDate();
  const planned = todo.length + done.length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || 0, h.currentStreak || 0), 0);
  const checkIns = serverLifetimeStats?.totalCompletions ?? habits.reduce((sum, h) => sum + (h.totalCompletions || 0), 0);
  const activeDays = serverLifetimeStats?.totalActiveDays ?? heatmap.filter((d) => d.count > 0).length;
  const years = serverLifetimeStats?.availableYears?.length ? serverLifetimeStats.availableYears : [new Date().getFullYear()];

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('growth.habitsTitle', 'Habits')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <button type="button" onClick={handleOpenCreateModal} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('habits.newHabit', 'New Habit')}
          </button>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      {loading && habits.length === 0 ? (
        <LoadingScreen fullScreen={false} size="md" />
      ) : habits.length === 0 ? (
        !loadError && (
          <EmptyState
            icon={CheckSquare}
            title={t('habits.firstTitle')}
            description={t('habits.firstDesc')}
            actionText={t('habits.newHabit')}
            onAction={handleOpenCreateModal}
          />
        )
      ) : (
        <>
          {/* Phones show the lists before the all-time numbers. */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Tile tone="indigo" title={isToday ? t('growth.doneToday', 'Done today') : t('habits.doneGroup')} className="col-span-2">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                <Big className="text-[3rem]">{num(done.length)} / {num(planned)}</Big>
                <Meta className="pb-1">
                  {planned === 0
                    ? t('habits.nonePlannedDay')
                    : todo.length === 0
                    ? isToday ? t('growth.allDone', 'All done for today') : t('habits.allDone')
                    : (isToday ? t('growth.left', '{n} left today') : t('habits.left')).replace('{n}', num(todo.length))}
                </Meta>
              </div>
              <HabitWeek days={week} selected={activeDate} onSelect={setSelectedDate} />
            </Tile>

            <Tile tone="coral" title={t('growth.bestStreak', 'Best streak')} className="order-last lg:order-none">
              <Big>{t('today.days', '{n} days').replace('{n}', num(bestStreak))}</Big>
              <Meta className="mt-auto">{t('growth.bestStreakHint', 'Your longest run on one habit')}</Meta>
            </Tile>
            <Tile title={t('growth.allTime', 'All time')} className="order-last lg:order-none">
              <Big>{num(checkIns)}</Big>
              <Meta className="mt-auto text-muted">{t('growth.checkIns', 'check-ins over {n} active days').replace('{n}', num(activeDays))}</Meta>
            </Tile>

            <div className={`col-span-2 lg:col-span-4 flex flex-col gap-5 sm:gap-6 py-2 min-w-0 transition-opacity ${shownDate === activeDate ? '' : 'opacity-50 pointer-events-none'}`}>
              {usedCategories.length > 1 && (
                <Choices
                  as="strip"
                  value={shownCategory}
                  onChange={setSelectedCategory}
                  options={[
                    { value: 'all', label: t('common.all', 'All') },
                    ...usedCategories.map((c) => ({ value: c, label: t(`habits.categories.${c}`, c) })),
                  ]}
                />
              )}
              {groups.map((group) => (
                <section key={group.id} className="flex flex-col gap-3" aria-labelledby={`habits-${group.id}`}>
                  <h2 id={`habits-${group.id}`} className="text-lg font-bold text-primary flex items-baseline gap-2">
                    {group.title}
                    <span className="text-sm font-semibold text-muted">{num(group.list.length)}</span>
                  </h2>
                  <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {group.list.map((habit) => (
                      <HabitCard key={habit._id} habit={habit} date={activeDate} onToggle={handleToggleHabit} onEdit={handleEditHabit} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>

          <HabitActivity
            heatmap={heatmap}
            period={selectedTimeframe}
            onPeriod={setSelectedTimeframe}
            years={years}
            longestRun={serverLifetimeStats?.bestStreak ?? bestStreak}
          />
        </>
      )}

      {/* Habit Creator / Editor Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingHabitId ? t('habits.editHabit') : t('habits.newHabit')} icon={CheckSquare} size="md">
        <ModalForm onSubmit={handleCreateHabit}>
          <Field label={t('habits.habitName')}>
            <input type="text" required placeholder={t('form.habitPlaceholder')} value={name} onChange={(e) => setName(e.target.value)} className="input-base" data-autofocus />
          </Field>

          <Choices label={t('common.category')} value={category} onChange={setCategory} options={HABIT_CATEGORIES.map((c) => ({ value: c, label: t(`habits.categories.${c}`, c) }))} />

          <Choices
            label={t('habits.frequency')}
            as="segment"
            value={targetFrequency}
            onChange={setTargetFrequency}
            options={['daily', 'weekly', 'custom'].map((f) => ({ value: f, label: t(`habits.${f}`) }))}
          />

          {targetFrequency === 'custom' && (
            <div className="flex flex-col gap-3">
              <Choices
                label={t('habits.selectDays', 'Which days?')}
                as="segment"
                value={customDays}
                onChange={handleToggleDay}
                options={DAYS_OF_WEEK.map(({ id, date }) => ({
                  value: id,
                  label: <span className="truncate text-[13px]">{date.toLocaleDateString(localeOf(language), { weekday: 'short' })}</span>,
                  title: date.toLocaleDateString(localeOf(language), { weekday: 'long' }),
                }))}
              />
              <Choices
                as="strip"
                value={DAY_PRESETS.find((p) => sameDays(p.days, customDays))?.value}
                onChange={(preset) => {
                  setCreateError('');
                  setCustomDays(DAY_PRESETS.find((p) => p.value === preset).days);
                }}
                options={DAY_PRESETS.map((p) => ({ value: p.value, label: t(`habits.${p.value}`) }))}
              />
            </div>
          )}

          <Choices
            label={t('habits.auto')}
            value={autoTracker}
            onChange={handleAutoTracker}
            options={[{ value: '', label: t('habits.autoOff') }, ...AUTO_TRACKERS.map((id) => ({ value: id, label: t(`habits.autoFrom.${id}`) }))]}
            hint={t(`habits.autoHint.${autoTracker || 'off'}`)}
          />
          {autoTracker === 'salah' && (
            <Choices
              label={t('habits.autoPrayer')}
              value={autoPrayer}
              onChange={(prayer) => setAutoFrom(prayer ? `salah:${prayer}` : 'salah')}
              options={[...AUTO_PRAYERS.map((p) => ({ value: p, label: t(`dashboard.salah${p}`, p) })), { value: '', label: t('habits.autoAllFive') }]}
            />
          )}
          {AUTO_TIMED.includes(autoTracker) && (
            <NumberField label={t('habits.autoMinutes')} optional stepBy={15} max={1440} step="1" inputMode="numeric" value={autoMinutes} onChange={setAutoMinutes} />
          )}

          <Field label={t('common.notes')} optional>
            <input type="text" placeholder={t('form.habitNotePlaceholder')} value={description} onChange={(e) => setDescription(e.target.value)} className="input-base" />
          </Field>

          <FormError>{createError}</FormError>
          <ModalFooter
            submitLabel={editingHabitId ? t('common.save') : t('common.create')}
            start={editingHabitId && (
              <Button variant="ghost" size="lg" icon={Trash2} className="!text-[var(--color-danger)] !px-3" onClick={() => handleDeleteHabit(editingHabitId)}>
                {t('common.delete')}
              </Button>
            )}
          />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default HabitsTracker;
