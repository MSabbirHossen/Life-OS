import React from 'react';
import { SALAH_STATUSES } from '../config/salah';
import { useLanguage } from '../context/LanguageContext';

// The ways to record one prayer. Choosing the chosen one again takes it back.
export const SalahChoices = ({ current, onChoose }) => {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
      {Object.keys(SALAH_STATUSES).map((status) => (
        <button
          key={status}
          type="button"
          onClick={() => onChoose(current === status ? 'pending' : status)}
          aria-pressed={current === status}
          className={`h-10 sm:h-9 px-0 sm:px-3 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            current === status ? SALAH_STATUSES[status] : 'bg-white/10 text-[var(--tile-ink-muted)] hover:bg-white/20 hover:text-white'
          }`}
        >
          {t(`today.status.${status}`)}
        </button>
      ))}
    </div>
  );
};

export default SalahChoices;
