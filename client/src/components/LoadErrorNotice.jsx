import React, { useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

// Shown when a page's data could not be loaded, so an empty page is never
// mistaken for "no data".
export const LoadErrorNotice = ({ onRetry }) => {
  const { t } = useLanguage();
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry?.();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      className="mb-4 flex items-center gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-rose-700 dark:text-rose-300"
    >
      <AlertTriangle className="w-5 h-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold">{t('loadError.title', "Couldn't load the latest data")}</p>
        <p className="text-[11px] font-medium opacity-90">
          {t('loadError.body', 'Check your connection and try again. What you see may be out of date or incomplete.')}
        </p>
      </div>
      <button
        type="button"
        onClick={retry}
        disabled={retrying}
        className="shrink-0 inline-flex items-center gap-1.5 min-h-[2.5rem] px-3 rounded-lg bg-rose-600 text-white text-xs font-bold active:scale-[0.98] disabled:opacity-60 cursor-pointer"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
        {t('loadError.retry', 'Retry')}
      </button>
    </div>
  );
};

export default LoadErrorNotice;
