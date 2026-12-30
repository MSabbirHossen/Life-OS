import React from 'react';
import { Clock, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notifyGuestAction } from '../utils/alerts';
import api from '../utils/api';
import { isPrayed, notePrayer } from '../utils/prayerLog';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Big, Meta, Tile } from './Bento';
import { SalahChoices } from './SalahChoices';

const PRAYERS = [
  { name: 'Fajr', icon: Sunrise },
  { name: 'Dhuhr', icon: Sun },
  { name: 'Asr', icon: Clock },
  { name: 'Maghrib', icon: Sunset },
  { name: 'Isha', icon: Moon },
];

const prayerOf = (log) => log.prayerName || log.salah;

// The five prayers of a day, with a status to pick for each. `logs` belong to
// the page; `onSaved` runs after one was saved, `onFailed` when it could not be.
export const SalahTile = ({ date, logs, setLogs, onSaved, onFailed, className }) => {
  const { t, num } = useLanguage();
  const { user } = useAuth();

  const choose = async (prayer, status) => {
    notePrayer(date, prayer, status);
    setLogs((prev) =>
      prev.some((l) => prayerOf(l) === prayer)
        ? prev.map((l) => (prayerOf(l) === prayer ? { ...l, status } : l))
        : [...prev, { prayerName: prayer, salah: prayer, status, date }]
    );
    if (!user) {
      notifyStreakUpdate();
      notifyGuestAction();
      return;
    }
    try {
      await api.post('/islamic/salah', { date, prayerName: prayer, salah: prayer, status });
      notifyStreakUpdate();
      onSaved?.();
    } catch (err) {
      console.error('Failed to update salah log', err);
      onFailed();
    }
  };

  return (
    <Tile tone="ink" title={t('today.salah')} className={className}>
      <div className="flex items-end gap-3">
        <Big className="text-[3rem]">{num(logs.filter((l) => isPrayed(l.status)).length)} / {num(PRAYERS.length)}</Big>
        <Meta className="pb-1">{t('deen.prayedToday')}</Meta>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {PRAYERS.map(({ name, icon: Icon }) => {
          const current = logs.find((l) => prayerOf(l) === name)?.status;
          const label = t(`dashboard.salah${name}`);
          return (
            <div key={name} className="rounded-lg bg-white/[.07] p-3 sm:p-3.5 flex flex-col gap-3" role="group" aria-label={label}>
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 opacity-80" aria-hidden="true" />
                <span className="font-bold text-base">{label}</span>
              </div>
              <SalahChoices current={current} onChoose={(status) => choose(name, status)} />
            </div>
          );
        })}
      </div>
    </Tile>
  );
};

export default SalahTile;
