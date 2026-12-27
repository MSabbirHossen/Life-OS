import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { usePrayerSettings } from '../hooks/usePrayerSettings';
import { TIMES, cityFor, cityName, clockPrayer, forbiddenTimes, formatPrayerTime, formatTimeRange, prayerName, prayerTimesOn } from '../utils/prayerTimes';
import { PrayerClock } from './PrayerClock';
import { Tile } from './Bento';

// The countdown clock and the day's prayer times for the chosen city, with the one on the clock marked.
export const PrayerTimesTile = ({ date, className = '' }) => {
  const { t, language } = useLanguage();
  const [settings] = usePrayerSettings();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const city = cityFor(settings.city);
  const times = prayerTimesOn(date, settings);
  const shown = clockPrayer(now, settings);
  const show = (at) => formatPrayerTime(at, language, city.timeZone);

  return (
    <Tile title={t('prayer.title')} link="/settings#prayer" linkLabel={city ? cityName(city, language) : t('settings.title')} className={className}>
      {!city ? (
        <p className="text-base font-semibold">{t('prayer.chooseCity')}</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
          <PrayerClock now={now} settings={settings} className="w-52 shrink-0" />
          <div className="w-full min-w-0 space-y-3">
            <ul className="grid grid-cols-3 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {TIMES.map((id) => {
                const isShown = shown.date === date && shown.id === id;
                return (
                  <li key={id} className={`min-w-0 rounded-2xl px-2 py-2.5 flex flex-col items-center gap-0.5 ${isShown ? 'bg-accent text-[var(--color-on-accent)]' : 'bg-subtle'}`}>
                    <span className="text-[13px] font-semibold truncate max-w-full">{prayerName(id, t)}</span>
                    <span className="text-sm font-bold whitespace-nowrap">{show(times[id])}</span>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-start gap-2 px-1 text-[13px]">
              <span className="mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full bg-[var(--color-forbidden)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">{t('prayer.forbidden')}</p>
                <p className="flex flex-wrap gap-x-3 text-muted">
                  {forbiddenTimes(date, settings).map((time) => (
                    <span key={time.id} className="whitespace-nowrap">{formatTimeRange(time, language, city.timeZone)}</span>
                  ))}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </Tile>
  );
};

export default PrayerTimesTile;
