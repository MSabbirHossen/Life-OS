import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { usePrayerSettings } from '../hooks/usePrayerSettings';
import { TIMES, cityFor, cityName, formatPrayerTime, nextPrayer, prayerName, prayerTimesOn } from '../utils/prayerTimes';
import { Tile, Big, Meta } from './Bento';

// The day's prayer times for the chosen city, with the next one marked.
export const PrayerTimesTile = ({ date, className = '' }) => {
  const { t, language } = useLanguage();
  const [settings] = usePrayerSettings();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const city = cityFor(settings.city);
  const times = prayerTimesOn(date, settings);
  const next = nextPrayer(now, settings);
  const show = (at) => formatPrayerTime(at, language, city.timeZone);

  return (
    <Tile title={t('prayer.title')} link="/settings#prayer" linkLabel={city ? cityName(city, language) : t('settings.title')} className={className}>
      {!city ? (
        <p className="text-base font-semibold">{t('prayer.chooseCity')}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big>{prayerName(next.id, t)} {show(next.at)}</Big>
            <Meta>{t('prayer.next')}</Meta>
          </div>
          <ul className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {TIMES.map((id) => {
              const isNext = next.date === date && next.id === id;
              return (
                <li key={id} className={`min-w-0 rounded-2xl px-2 py-2.5 flex flex-col items-center gap-0.5 ${isNext ? 'bg-accent text-[var(--color-on-accent)]' : 'bg-subtle'}`}>
                  <span className="text-[13px] font-semibold truncate max-w-full">{prayerName(id, t)}</span>
                  <span className="text-sm font-bold whitespace-nowrap">{show(times[id])}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Tile>
  );
};

export default PrayerTimesTile;
