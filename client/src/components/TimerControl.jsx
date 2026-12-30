import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Square, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTimer } from '../hooks/useTimer';
import { showConfirmDialog } from '../utils/alerts';
import { formatCountdown } from '../utils/prayerTimes';
import { pill } from './bentoStyles';

const Elapsed = ({ since }) => {
  const { language } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="font-heading text-xl font-extrabold tabular-nums" role="timer">{formatCountdown(now - since, language)}</span>;
};

// Starts a timer for `page`. Stopping opens the form of the page it belongs to,
// filled in; the timer goes on until that is saved.
export const TimerControl = ({ page, className = '' }) => {
  const { t } = useLanguage();
  const { timer, start, clear } = useTimer();
  const navigate = useNavigate();

  if (!timer) {
    return (
      <button type="button" onClick={() => start(page)} className={`${pill.base} ${pill.surface} self-start ${className}`}>
        <Play className="w-4 h-4" aria-hidden="true" />
        {t('timer.start')}
      </button>
    );
  }

  const discard = async () => {
    const sure = await showConfirmDialog({ title: t('timer.discardTitle'), text: t('timer.discardText'), confirmButtonText: t('timer.discard') });
    if (sure) clear();
  };

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-surface text-primary p-2 ps-4 ${className}`}>
      <span className="flex-1 min-w-24 flex flex-col">
        <span className="text-[13px] font-semibold text-muted">{t(timer.page === '/study' ? 'timer.study' : 'timer.time')}</span>
        <Elapsed since={timer.startedAt} />
      </span>
      <button type="button" onClick={() => navigate(`${timer.page}?new=timer`)} className={`${pill.base} ${pill.primary}`}>
        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
        {t('timer.stop')}
      </button>
      <button type="button" onClick={discard} className="icon-btn" title={t('timer.discard')} aria-label={t('timer.discard')}>
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};

export default TimerControl;
