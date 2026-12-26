import React, { useState } from 'react';
import { CalendarSearch, ChevronLeft, ChevronRight } from 'lucide-react';
import { Modal } from '../Modal';
import { useLanguage } from '../../context/LanguageContext';
import { addMonths, daysBetween } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { formatHijriMonths } from '../../utils/hijri';

// Jumps to any month of any year.
export const MonthPicker = ({ date, today, onPick, onClose }) => {
  const { t, language, isRTL } = useLanguage();
  const [year, setYear] = useState(Number(date.slice(0, 4)));
  const Back = isRTL ? ChevronRight : ChevronLeft;
  const Forward = isRTL ? ChevronLeft : ChevronRight;
  const arrow = 'w-11 h-11 rounded-full bg-subtle text-secondary hover:text-primary flex items-center justify-center cursor-pointer';
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`);

  // The same day of that month, or its last one when it is shorter.
  const pick = (first) => {
    const months = (year - Number(date.slice(0, 4))) * 12 + Number(first.slice(5, 7)) - Number(date.slice(5, 7));
    onPick(first.slice(0, 7) === today.slice(0, 7) ? today : addMonths(date, months));
  };

  return (
    <Modal isOpen onClose={onClose} title={t('calendar.chooseMonth')} icon={CalendarSearch} size="sm">
      <div data-untracked className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <button type="button" className={arrow} onClick={() => setYear(year - 1)} aria-label={t('calendar.previousYear')}>
            <Back className="w-5 h-5" />
          </button>
          <span className="text-xl font-extrabold text-primary" aria-live="polite">{formatDay(months[0], language, { year: 'numeric' })}</span>
          <button type="button" className={arrow} onClick={() => setYear(year + 1)} aria-label={t('calendar.nextYear')}>
            <Forward className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {months.map((first) => {
            const last = addMonths(first, 1);
            const chosen = first.slice(0, 7) === date.slice(0, 7);
            const current = first.slice(0, 7) === today.slice(0, 7);
            return (
              <button
                key={first}
                type="button"
                aria-pressed={chosen}
                aria-current={current ? 'date' : undefined}
                onClick={() => pick(first)}
                className={`min-h-16 px-1.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-colors ${
                  chosen
                    ? 'bg-accent text-[var(--color-on-accent)]'
                    : current
                      ? 'bg-[var(--color-accent-light)] text-accent'
                      : 'bg-subtle text-primary hover:bg-[var(--color-surface-active)]'
                }`}
              >
                <span className="text-[15px] leading-none font-bold">{formatDay(first, language, { month: 'long' })}</span>
                <span className={`text-[11px] leading-tight ${chosen || current ? 'opacity-90' : 'text-muted'}`}>
                  {/* The Hijri month at its middle: the one it mostly holds. */}
                  {formatHijriMonths(`${first.slice(0, 8)}${Math.floor(daysBetween(first, last) / 2)}`, `${first.slice(0, 8)}${Math.floor(daysBetween(first, last) / 2)}`, language)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};

export default MonthPicker;
