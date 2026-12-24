import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getFormattedDate } from '../utils/dateHelpers';
import { formatLongDate } from '../utils/hijri';

const shiftDate = (value, days) => {
  let date;
  if (typeof value === 'string' && value.includes('-')) {
    const [y, m, d] = value.split('-').map(Number);
    date = new Date(y, m - 1, d);
  } else {
    date = new Date(value);
  }
  date.setDate(date.getDate() + days);
  return getFormattedDate(date);
};

// The day every tracker shows: previous / next day, a date picker, and a way
// back to today.
export const DateControl = ({ selectedDate, setSelectedDate }) => {
  const { t, isRTL, language } = useLanguage();
  const dateInputRef = useRef(null);
  const currentDate = selectedDate || getFormattedDate();
  const isToday = currentDate === getFormattedDate();

  // The year only matters when it isn't this one.
  const sameYear = currentDate.slice(0, 4) === getFormattedDate().slice(0, 4);
  const dayAndMonth = { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) };
  const label = formatLongDate(currentDate, language, { weekday: 'short', ...dayAndMonth });
  // Phones leave out the weekday, so the day fits beside the page tabs.
  const shortLabel = formatLongDate(currentDate, language, dayAndMonth);

  const openPicker = () => {
    try {
      if (dateInputRef.current?.showPicker) dateInputRef.current.showPicker();
      else dateInputRef.current?.focus();
    } catch {
      dateInputRef.current?.focus();
    }
  };

  const BackIcon = isRTL ? ChevronRight : ChevronLeft;
  const ForwardIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <div className="flex items-center sm:gap-1 bg-surface p-1 rounded-2xl card-shadow min-w-0">
      <button
        type="button"
        onClick={() => setSelectedDate(shiftDate(currentDate, -1))}
        className="w-9 sm:w-10 h-10 flex items-center justify-center rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors cursor-pointer shrink-0"
        aria-label={t('common.prevDay', 'Previous Day')}
        title={t('common.prevDay', 'Previous Day')}
      >
        <BackIcon className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={openPicker}
        className="relative flex items-center gap-2 h-10 px-1.5 sm:px-2.5 rounded-xl hover:bg-subtle transition-colors cursor-pointer min-w-0"
        title={t('common.selectDate', 'Choose a date')}
      >
        <Calendar className="hidden sm:block w-4 h-4 text-accent shrink-0" aria-hidden="true" />
        <span className="sm:hidden text-primary font-semibold text-sm whitespace-nowrap">{shortLabel}</span>
        <span className="hidden sm:inline text-primary font-semibold text-sm whitespace-nowrap">{label}</span>
        <input
          ref={dateInputRef}
          type="date"
          value={currentDate}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="sr-only"
          tabIndex={-1}
          aria-label={t('common.selectDate', 'Choose a date')}
        />
      </button>

      <button
        type="button"
        onClick={() => setSelectedDate(shiftDate(currentDate, 1))}
        className="w-9 sm:w-10 h-10 flex items-center justify-center rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors cursor-pointer shrink-0"
        aria-label={t('common.nextDay', 'Next Day')}
        title={t('common.nextDay', 'Next Day')}
      >
        <ForwardIcon className="w-4 h-4" />
      </button>

      {!isToday && (
        <button
          type="button"
          onClick={() => setSelectedDate(getFormattedDate())}
          className="h-10 px-2 sm:px-3 text-xs font-bold text-accent hover:bg-[var(--color-accent-light)] rounded-xl transition-colors cursor-pointer shrink-0"
        >
          {t('common.today', 'Today')}
        </button>
      )}
    </div>
  );
};

export default DateControl;
