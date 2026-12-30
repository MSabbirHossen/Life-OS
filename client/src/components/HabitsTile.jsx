import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notifyError } from '../utils/alerts';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { groupHabits, isDone } from '../utils/habits';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Meta, Tile } from './Bento';
import { LogTick } from './Log';

const SHOWN = 6;
const sortedFor = (habits, date) => {
  const { todo, done } = groupHabits(habits, date);
  return [...todo, ...done].map((h) => h._id);
};

// The habits due on a day, to tick. Loaded again when `stamp` changes, since a
// prayer or a workout can tick a habit too. `onChanged` runs after a tick.
export const HabitsTile = ({ date, stamp, onChanged, ...tile }) => {
  const { t, num } = useLanguage();
  const { user } = useAuth();
  const key = `/habits?date=${date}`;
  const [habits, setHabits] = useState(() => getLocalCache(key)?.data || []);
  // Kept while ticking, so a row does not move away under the finger.
  const [order, setOrder] = useState(() => sortedFor(getLocalCache(key)?.data || [], date));
  const latest = useRef(0);

  const load = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    try {
      const { data } = await api.get(key);
      if (request !== latest.current) return;
      const list = Array.isArray(data) ? data : [];
      setLocalCache(key, list);
      setHabits(list);
      setOrder((now) => {
        const next = sortedFor(list, date);
        return next.length === now.length && next.every((id) => now.includes(id)) ? now : next;
      });
    } catch (err) {
      // The page itself says when loading fails.
      console.error('Failed to load habits', err);
    }
  }, [key, date]);

  useEffect(() => {
    if (user) load();
  }, [user, load, stamp]);

  const tick = async (habit) => {
    const done = !isDone(habit);
    latest.current += 1; // An answer on its way is out of date now.
    setHabits((prev) => prev.map((h) => (h._id === habit._id ? { ...h, completedToday: done, isCompletedToday: done } : h)));
    try {
      await api.post(`/habits/${habit._id}/toggle`, { date });
      notifyStreakUpdate();
      onChanged();
    } catch (err) {
      console.error('Failed to toggle habit', err);
      notifyError(err, t('toast.saveFailed'));
      load();
    }
  };

  const rows = order.map((id) => habits.find((h) => h._id === id)).filter(Boolean);
  const more = rows.length - SHOWN;

  return (
    <Tile title={t('today.habitsTitle')} link="/habits" linkLabel={t('today.open')} {...tile}>
      {rows.length === 0 ? (
        <Meta>{habits.length ? t('habits.nonePlanned') : t('today.noHabits')}</Meta>
      ) : (
        <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
          {rows.slice(0, SHOWN).map((habit) => {
            const done = isDone(habit);
            return (
              <li key={habit._id} className="flex items-center gap-3 min-h-12 min-w-0">
                <LogTick done={done} label={habit.name} onClick={() => tick(habit)} />
                <bdi className={`min-w-0 text-[15px] font-semibold break-words ${done ? 'text-muted line-through' : ''}`}>{habit.name}</bdi>
              </li>
            );
          })}
        </ul>
      )}
      {more > 0 && (
        <Link to="/habits" className="self-start min-h-8 inline-flex items-center text-sm font-semibold text-accent no-underline hover:underline">
          {t('today.moreHabits').replace('{n}', num(more))}
        </Link>
      )}
    </Tile>
  );
};

export default HabitsTile;
