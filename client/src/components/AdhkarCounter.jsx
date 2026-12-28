import React, { useEffect, useRef, useState } from 'react';
import { Card } from './Card';
import { History, RotateCcw, Check, CheckCircle2, ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { DhikrHistory } from './DhikrHistory';
import { DHIKR, SETS, SET_ORDER } from '../config/adhkar';
import api from '../utils/api';
import { queueDay, sendDays } from '../utils/dhikrLog';
import { getFormattedDate } from '../utils/dateHelpers';
import { addCount, isDone, isSetDone, openAt, openNext, readCounts, restart, storageKey, writeCounts } from '../utils/adhkarCount';

const RADIUS = 64;
const AROUND = 2 * Math.PI * RADIUS;
// Long enough to see that a round is complete, and to ignore a double tap.
const PAUSE_MS = 700;
// Counts go to the account once the tapping stops.
const SEND_AFTER_MS = 3000;

const load = (userId) => {
  try {
    return readCounts(localStorage.getItem(storageKey(userId)));
  } catch {
    return readCounts(null);
  }
};

const stepButton =
  'min-h-10 px-3.5 rounded-xl text-xs font-bold bg-subtle text-secondary hover:text-primary hover:bg-surface disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer';
const roundButton =
  'w-10 h-10 shrink-0 rounded-full flex items-center justify-center bg-subtle text-secondary hover:text-primary transition-colors cursor-pointer';

/**
 * `onFinish(set, date)` is called when the last dhikr of a set is completed.
 * Give it `key={userId}` too: each account has its own counts.
 */
export const AdhkarCounter = ({ userId, onFinish }) => {
  const { t, num, language } = useLanguage();
  const [{ state, set }, setView] = useState(() => load(userId));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pausing, setPausing] = useState(false);
  const timer = useRef(null);
  const sendTimer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Sends what is waiting on arrival, when back online, and before leaving.
  useEffect(() => {
    if (!userId) return undefined;
    const send = () => {
      clearTimeout(sendTimer.current);
      // Offline: it stays on the device and goes next time.
      sendDays(localStorage, userId, api).catch(() => {});
    };
    const onHidden = () => document.visibilityState === 'hidden' && send();
    send();
    window.addEventListener('online', send);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      send();
      window.removeEventListener('online', send);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [userId]);

  // An app left open overnight starts the new day fresh.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && state.date !== getFormattedDate()) setView(load(userId));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [state.date, userId]);

  const show = (nextState, nextSet = set) => {
    clearTimeout(timer.current);
    setPausing(false);
    setView({ state: nextState, set: nextSet });
    try {
      localStorage.setItem(storageKey(userId), writeCounts(nextState, nextSet));
      if (userId && nextState.said !== state.said) {
        queueDay(localStorage, userId, nextState);
        clearTimeout(sendTimer.current);
        sendTimer.current = setTimeout(() => sendDays(localStorage, userId, api).catch(() => {}), SEND_AFTER_MS);
      }
    } catch {
      // Storage is full or off: the counter still works until the page closes.
    }
  };

  const items = SETS[set];
  const index = state.at[set];
  const [id, times, book, number] = items[index];
  const dhikr = DHIKR[id];
  const count = state.counts[set][index];
  const allDone = isSetDone(set, state.counts);
  const finished = allDone && times > 0 && !pausing;
  const timesText = (n) => (n === 0 ? t('adhkar.noNumber') : n === 1 ? t('adhkar.once') : t('adhkar.times').replace('{n}', num(n)));

  const add = (by) => {
    if (pausing || isDone(set, index, state.counts)) return;
    const next = addCount(state, set, by);
    show(next);
    if (!isDone(set, index, next.counts)) return;
    setPausing(true);
    timer.current = setTimeout(() => show(openNext(next, set)), PAUSE_MS);
    if (isSetDone(set, next.counts)) onFinish?.(set, next.date);
  };

  const move = (by) => show(openAt(state, set, (index + by + items.length) % items.length));

  return (
    <Card hover title={t('adhkar.title')} subtitle={t('adhkar.subtitle')} icon={Repeat}>
      <DhikrHistory isOpen={historyOpen} onClose={() => setHistoryOpen(false)} userId={userId} today={state} />
      <div className="flex flex-col gap-3.5 pt-1">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('adhkar.choose')}>
          {SET_ORDER.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={set === name}
              onClick={() => show(openNext(state, name), name)}
              className={`min-h-10 px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${set === name
                ? 'bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 border-emerald-500/40'
                : 'bg-subtle text-primary border-theme hover:border-theme-strong'
                }`}
            >
              {name !== 'any' && isSetDone(name, state.counts) && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              {t(`adhkar.sets.${name}`)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} className={roundButton} aria-label={t('adhkar.previous')}>
            <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0 text-center" aria-live="polite">
            <p className="m-0 text-sm font-bold text-primary">{dhikr.name[language] || dhikr.name.en}</p>
            <p className="m-0 text-xs text-secondary">
              {t('adhkar.position').replace('{n}', num(index + 1)).replace('{total}', num(items.length))} · {timesText(times)}
            </p>
          </div>
          <button type="button" onClick={() => move(1)} className={roundButton} aria-label={t('adhkar.next')}>
            <ChevronRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        {/* One height for every dhikr, so the counter stays under the thumb. */}
        <div key={`${set}-${index}`} tabIndex={0} className="h-64 overflow-y-auto px-3.5 py-3 bg-subtle rounded-[22px] border border-theme/80 flex flex-col">
          <div className="my-auto text-center flex flex-col gap-2">
            {dhikr.ar.map((part) => (
              <p key={part} lang="ar" dir="rtl" className="hadith-text m-0 text-xl sm:text-2xl text-primary text-center!">
                {part}
              </p>
            ))}
            {language !== 'ar' && <p className="m-0 text-sm text-secondary">{dhikr[language] || dhikr.en}</p>}
            <p className="m-0 text-xs font-semibold text-secondary">
              {t(`adhkar.sources.${book}`)} {num(number, { useGrouping: false })}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => (finished ? show(restart(state, set)) : add(1))}
            className="relative w-40 h-40 rounded-full cursor-pointer select-none touch-manipulation transition-transform duration-150 active:scale-95"
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r={RADIUS} className="text-secondary stroke-current" opacity="0.2" strokeWidth="9" fill="transparent" />
              <circle
                cx="80"
                cy="80"
                r={RADIUS}
                className="text-emerald-600 dark:text-emerald-400 stroke-current transition-all duration-200 ease-out"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={AROUND}
                strokeDashoffset={AROUND * (1 - (times ? count / times : 0))}
                opacity={times && count ? 1 : 0}
                fill="transparent"
              />
            </svg>
            <span className="absolute inset-[22px] rounded-full flex flex-col items-center justify-center text-center px-3">
              {finished || pausing || isDone(set, index, state.counts) ? (
                <>
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mb-1" aria-hidden="true" />
                  <span className="text-xs font-bold text-primary">{finished ? t('adhkar.allDone') : t('adhkar.done')}</span>
                  {finished && <span className="text-xs text-secondary mt-0.5">{t('adhkar.again')}</span>}
                </>
              ) : (
                <>
                  <span className="text-4xl font-extrabold text-primary tracking-tight">{num(count)}</span>
                  {times > 0 && <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">/ {num(times)}</span>}
                  <span className="text-xs font-bold text-secondary mt-0.5">{t('adhkar.tap')}</span>
                </>
              )}
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => show(addCount(state, set, -1))} disabled={count === 0 || pausing} className={stepButton} aria-label={t('adhkar.takeAway')}>
              <bdi>−{num(1)}</bdi>
            </button>
            {(times === 0 || times > 10) && (
              <button type="button" onClick={() => add(10)} disabled={pausing || isDone(set, index, state.counts)} className={stepButton} aria-label={t('adhkar.addTen')}>
                <bdi>+{num(10)}</bdi>
              </button>
            )}
            <button type="button" onClick={() => show(restart(state, set))} className={`${stepButton} flex items-center gap-1.5`}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> {t('adhkar.reset')}
            </button>
            <button type="button" onClick={() => setHistoryOpen(true)} className={`${stepButton} flex items-center gap-1.5`}>
              <History className="w-3.5 h-3.5" aria-hidden="true" /> {t('adhkar.history.open')}
            </button>
          </div>
        </div>

        <details className="border-t border-subtle/80 pt-2">
          <summary className="min-h-10 flex items-center justify-center text-xs font-bold text-secondary cursor-pointer">{t('adhkar.all')}</summary>
          <ul className="m-0 p-0 list-none flex flex-col gap-1">
            {items.map(([itemId, itemTimes], i) => (
              <li key={itemId}>
                <button
                  type="button"
                  onClick={() => show(openAt(state, set, i))}
                  aria-current={i === index ? 'true' : undefined}
                  className={`w-full min-h-10 px-3 rounded-xl flex items-center justify-between gap-3 text-start text-xs cursor-pointer ${i === index ? 'bg-emerald-500/15 font-bold text-primary' : 'text-primary hover:bg-subtle'}`}
                >
                  <span className="min-w-0">{DHIKR[itemId].name[language] || DHIKR[itemId].name.en}</span>
                  <span className="shrink-0 text-secondary flex items-center gap-1">
                    {isDone(set, i, state.counts) ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label={t('adhkar.done')} /> : timesText(itemTimes)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Card>
  );
};

export default AdhkarCounter;
