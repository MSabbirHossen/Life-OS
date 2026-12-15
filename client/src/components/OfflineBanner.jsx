import React from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

// Shown while the device has no connection. Pages keep showing cached data
// where they have it; saving needs a connection.
export const OfflineBanner = () => {
  const online = useOnlineStatus();
  const { t } = useLanguage();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-amber-700 dark:text-amber-300"
    >
      <WifiOff className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs font-bold">{t('offline.title', "You're offline")}</p>
        <p className="text-[11px] font-medium opacity-90">
          {t('offline.body', 'Showing saved data where available. Changes need a connection.')}
        </p>
      </div>
    </div>
  );
};

export default OfflineBanner;
