import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useLanguage } from '../context/LanguageContext';
import { DHIKR, SET_ORDER } from '../config/adhkar';
import { formatLongDate } from '../utils/hijri';
import { monthRange, sendDays, totalOf } from '../utils/dhikrLog';
import api from '../utils/api';

const Day = ({ day, open }) => {
  const { t, num, language } = useLanguage();
  const sets = SET_ORDER.filter((set) => day.said[set]);
  const total = totalOf(day.said);
  return (
    <details open={open} className="rounded-[18px] bg-subtle px-4 py-1">
      <summary className="min-h-12 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 cursor-pointer">
        <span className="text-sm font-bold text-primary">
          {formatLongDate(day.date, language, { weekday: 'short', day: 'numeric', month: 'long' })}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-xs font-semibold text-secondary">
          {['morning', 'evening'].filter((set) => day[set]).map((set) => (
            <span key={set} className="flex items-center gap-1 text-emerald-900 dark:text-emerald-300">
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> {t(`adhkar.sets.${set}`)}
            </span>
          ))}
          {total > 0 && <span>{t('adhkar.history.said').replace('{n}', num(total))}</span>}
        </span>
      </summary>
      <div className="flex flex-col gap-3 pb-3">
        {sets.map((set) => (
          <section key={set}>
            <h4 className="m-0 mb-1 text-xs font-bold text-secondary">{t(`adhkar.sets.${set}`)}</h4>
            <ul className="m-0 p-0 list-none flex flex-col gap-1">
              {Object.entries(day.said[set]).map(([id, times]) => (
                <li key={id} className="flex justify-between gap-3 text-sm text-primary">
                  <span className="min-w-0">{DHIKR[id]?.name[language] || DHIKR[id]?.name.en || id}</span>
                  <span className="shrink-0 font-bold">{num(times)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {total === 0 && <p className="m-0 text-sm text-secondary">{t('adhkar.history.tickedOnly')}</p>}
      </div>
    </details>
  );
};

/** What was said each day, a month at a time. A guest sees only `today`, from this device. */
export const DhikrHistory = ({ isOpen, onClose, userId, today }) => {
  const { t, language } = useLanguage();
  const [back, setBack] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState({ key: '', days: [], failed: false });
  const { from, to } = monthRange(new Date(), back);
  const key = `${from} ${attempt}`;
  const loading = Boolean(userId) && loaded.key !== key;

  useEffect(() => {
    if (!isOpen || !userId) return undefined;
    let current = true;
    const load = async () => {
      // What was just counted belongs in the list too. If it cannot be sent, neither can the list load.
      await sendDays(localStorage, userId, api).catch(() => {});
      return (await api.get(`/islamic/adhkar/history?from=${from}&to=${to}`)).data;
    };
    load().then(
      (days) => current && setLoaded({ key, days, failed: false }),
      () => current && setLoaded({ key, days: [], failed: true }),
    );
    return () => {
      current = false;
    };
  }, [isOpen, userId, from, to, key]);

  const close = () => {
    setBack(0);
    setAttempt((n) => n + 1); // load again next time: more may have been said
    onClose();
  };

  const days = userId ? loaded.days : totalOf(today.said) > 0 ? [{ morning: false, evening: false, ...today }] : [];
  const arrow = 'w-11 h-11 rounded-full flex items-center justify-center bg-subtle text-secondary hover:text-primary disabled:opacity-40 cursor-pointer';

  return (
    <Modal isOpen={isOpen} onClose={close} title={t('adhkar.history.title')} subtitle={t('adhkar.history.subtitle')} icon={History} tone="teal" size="sm">
      <div className="flex flex-col gap-3">
        {userId ? (
          <div className="flex items-center justify-between">
            <button type="button" className={arrow} onClick={() => setBack(back + 1)} aria-label={t('adhkar.history.older')}>
              <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <span className="text-sm font-bold text-primary" aria-live="polite">
              {formatLongDate(from, language, { month: 'long', year: 'numeric' })}
            </span>
            <button type="button" className={arrow} onClick={() => setBack(back - 1)} disabled={back === 0} aria-label={t('adhkar.history.newer')}>
              <ChevronRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <p className="m-0 text-sm text-secondary">{t('adhkar.history.guest')}</p>
        )}

        {loading ? (
          <p className="m-0 py-8 text-center text-sm text-secondary" role="status">{t('common.loading')}</p>
        ) : userId && loaded.failed ? (
          <div className="py-6 flex flex-col items-center gap-3 text-center" role="alert">
            <p className="m-0 text-sm text-secondary">{t('adhkar.history.failed')}</p>
            <Button variant="secondary" onClick={() => setAttempt(attempt + 1)}>{t('adhkar.history.retry')}</Button>
          </div>
        ) : days.length === 0 ? (
          <p className="m-0 py-8 text-center text-sm text-secondary">{t('adhkar.history.empty')}</p>
        ) : (
          days.map((day, i) => <Day key={day.date} day={day} open={i === 0} />)
        )}
      </div>
    </Modal>
  );
};

export default DhikrHistory;
