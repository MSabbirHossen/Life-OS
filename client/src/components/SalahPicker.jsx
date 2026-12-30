import React, { useState } from 'react';
import { usePrayerSettings } from '../hooks/usePrayerSettings';
import { useLanguage } from '../context/LanguageContext';
import { getFormattedDate } from '../utils/dateHelpers';
import { prayerTimesOn } from '../utils/prayerTimes';
import { SalahChoices } from './SalahChoices';

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const TONES = {
  pending: 'bg-white/10 text-[var(--tile-ink-muted)] hover:bg-white/15',
  onTime: 'bg-emerald-600 text-white',
  jamaah: 'bg-emerald-600 text-white',
  late: 'bg-amber-400 text-amber-950',
  missed: 'bg-rose-400 text-rose-950',
  qada: 'bg-amber-400 text-amber-950',
};

// The latest prayer that is due but not recorded yet.
const waitingPrayer = (date, statuses, settings) => {
  const now = new Date();
  const today = getFormattedDate(now);
  if (date > today) return null;
  const times = date === today ? prayerTimesOn(date, settings) : null;
  return PRAYERS.filter((p) => (statuses[p] || 'pending') === 'pending' && (!times || times[p.toLowerCase()] <= now)).at(-1) || null;
};

// The five prayers of a day in one row, with the choices for one of them below:
// the one waiting to be recorded, or the one tapped. Give it a `key` per day.
export const SalahPicker = ({ date, statuses, onChoose }) => {
  const { t } = useLanguage();
  const [settings] = usePrayerSettings();
  const [picked, setPicked] = useState(null);
  const open = picked || waitingPrayer(date, statuses, settings);

  // Stays on this prayer, so a second tap can't land on the next one.
  const choose = (status) => {
    setPicked(open);
    onChoose(open, status);
  };

  return (
    <>
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
        {PRAYERS.map((prayer) => {
          const status = statuses[prayer] || 'pending';
          const label = t(`dashboard.salah${prayer}`);
          const said = status === 'pending' ? t('today.status.pending') : t(`today.status.${status}`);
          return (
            <button
              key={prayer}
              type="button"
              onClick={() => setPicked(prayer)}
              aria-pressed={open === prayer}
              aria-label={`${label}: ${said}`}
              className={`min-h-16 min-w-0 rounded-lg px-1 sm:px-2.5 py-3 flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer transition-colors ${TONES[status] || TONES.pending} ${open === prayer ? 'ring-2 ring-white/80' : ''}`}
            >
              <span className="font-bold text-[13px] sm:text-base">{label}</span>
              <span className="text-xs sm:text-[13px] opacity-90">{status === 'pending' ? '–' : said}</span>
            </button>
          );
        })}
      </div>
      {open ? (
        <div role="group" aria-label={t(`dashboard.salah${open}`)} className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{t('today.salahAsk').replace('{prayer}', t(`dashboard.salah${open}`))}</p>
          <SalahChoices current={statuses[open]} onChoose={choose} />
        </div>
      ) : (
        <p className="text-[13px] text-[var(--tile-ink-muted)]">{t('today.salahHint')}</p>
      )}
    </>
  );
};

export default SalahPicker;
