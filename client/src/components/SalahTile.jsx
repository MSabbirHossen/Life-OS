import React from 'react';
import { Clock, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notifyGuestAction } from '../utils/alerts';
import api from '../utils/api';
import { isPrayed, notePrayer } from '../utils/prayerLog';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Big, Meta, Tile } from './Bento';

const PRAYERS = [
  { name: 'Fajr', icon: Sunrise },
  { name: 'Dhuhr', icon: Sun },
  { name: 'Asr', icon: Clock },
  { name: 'Maghrib', icon: Sunset },
  { name: 'Isha', icon: Moon },
];

// Each status, with its colour once chosen.
const STATUSES = {
  onTime: 'bg-[#3DBFA8] text-[#06261F]',
  jamaah: 'bg-[#3DBFA8] text-[#06261F]',
  late: 'bg-[#F0A85A] text-[#3A1E05]',
  missed: 'bg-[#F2876F] text-[#3A0F05]',
  qada: 'bg-[#F0A85A] text-[#3A1E05]',
};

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
            <div key={name} className="rounded-[20px] bg-white/[.07] p-3 sm:p-3.5 flex flex-col gap-3" role="group" aria-label={label}>
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 opacity-80" aria-hidden="true" />
                <span className="font-bold text-base">{label}</span>
              </div>
              <div className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
                {Object.keys(STATUSES).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => choose(name, status)}
                    aria-pressed={current === status}
                    className={`h-10 sm:h-9 px-0 sm:px-3 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      current === status ? STATUSES[status] : 'bg-white/10 text-[var(--tile-ink-muted)] hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    {t(`today.status.${status}`)}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Tile>
  );
};

export default SalahTile;
