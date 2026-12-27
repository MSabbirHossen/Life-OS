import React from 'react';
import { MoonStar, Sun } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { cityFor, clockArcs, clockPrayer, currentPrayer, dateIn, dayFraction, forbiddenTimes, formatCountdown, formatPrayerTime, nextPrayer, prayerName } from '../utils/prayerTimes';

// The same measures as the home screen widgets (PrayerClock.swift and PrayerClock.java).
const RADIUS = 41.5;
const WIDTH = 7;

const point = (turn) => {
  const angle = turn * 2 * Math.PI - Math.PI / 2;
  return [50 + RADIUS * Math.cos(angle), 50 + RADIUS * Math.sin(angle)];
};

const path = (start, sweep) =>
  `M ${point(start).join(' ')} A ${RADIUS} ${RADIUS} 0 ${sweep > 0.5 ? 1 : 0} 1 ${point(start + sweep).join(' ')}`;

// Room for the round ends and a gap to the next arc.
const arcPath = (from, to) => path(from + 6 / 360, Math.max(to - from - 12 / 360, 0.001));

// The time left for the current prayer or until the next one (a setting),
// inside a 24-hour ring (midnight at the top) with an arc for each prayer's time
// and the forbidden times in red. Needs a chosen city.
export const PrayerClock = ({ now, settings, className = '' }) => {
  const { t, language } = useLanguage();
  const { timeZone } = cityFor(settings.city);
  const next = nextPrayer(now, settings);
  const current = currentPrayer(now, settings);
  const shown = clockPrayer(now, settings);
  const [x, y] = point(dayFraction(now, timeZone));
  const today = dateIn(now, timeZone);
  const forbidden = forbiddenTimes(today, settings);
  const isForbidden = forbidden.some(({ from, to }) => from <= now && now < to);

  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} stroke="var(--color-bg-subtle)" strokeWidth={WIDTH} />
        {clockArcs(today, settings).map(({ id, from, to }) => {
          const start = dayFraction(new Date(from), timeZone);
          const opacity = id === current?.id ? 1 : from === next.at.getTime() ? 0.5 : 0.2;
          return (
            <path
              key={from}
              d={arcPath(start, start + (to - from) / 86400000)}
              stroke="var(--color-accent)"
              strokeWidth={WIDTH}
              strokeLinecap="round"
              opacity={opacity}
            />
          );
        })}
        {forbidden.map(({ id, from, to }) => (
          <path key={id} d={path(dayFraction(new Date(from), timeZone), (to - from) / 86400000)} stroke="var(--color-forbidden)" strokeWidth={WIDTH} />
        ))}
        <circle cx={x} cy={y} r="5.2" fill="var(--color-surface)" />
        <circle cx={x} cy={y} r="3.4" fill={isForbidden ? 'var(--color-forbidden)' : 'var(--color-accent)'} />
      </svg>
      <MoonStar className="absolute left-1/2 top-[16%] w-[8%] h-[8%] -translate-x-1/2 text-muted" aria-hidden="true" />
      <Sun className="absolute left-1/2 bottom-[16%] w-[8%] h-[8%] -translate-x-1/2 text-muted" aria-hidden="true" />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs font-semibold leading-tight text-muted">{t(shown.isNow ? 'prayer.now' : 'prayer.next')}</span>
        <span className="text-lg font-bold leading-tight text-accent">{prayerName(shown.id, t)}</span>
        <span role="timer" dir="ltr" className="font-heading text-[28px] font-extrabold leading-tight tabular-nums">
          {formatCountdown(shown.until - now, language)}
        </span>
        <span className="text-xs font-semibold text-muted">{shown.isNow ? t('prayer.remaining') : formatPrayerTime(shown.until, language, timeZone)}</span>
      </div>
    </div>
  );
};

export default PrayerClock;
