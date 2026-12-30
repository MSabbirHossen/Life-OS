import React from 'react';
import { Check, Flame, Link2, Pencil } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatLongDate, formatNumber } from '../../utils/hijri';
import { categoryOf, DAY_CODES, doneDays, habitStatus, isDone, readAutoFrom, weekOf } from '../../utils/habits';

const statusText = ({ kind, days, done, of }, t, num) => {
  switch (kind) {
    case 'streak':
      return t('today.streakLine', '{n}-day streak').replace('{n}', num(days));
    case 'weekCount':
      return t('habits.weekCount').replace('{a}', num(done)).replace('{b}', num(of));
    case 'weekDone':
      return t('habits.weekDone');
    case 'weekOpen':
      return t('habits.weekOpen');
    case 'lastDone':
      return days === 1 ? t('habits.lastDoneYesterday') : t('habits.lastDone').replace('{n}', num(days));
    default:
      return t('habits.notStarted');
  }
};

// One habit: tick it, see its week, or open it to edit.
export const HabitCard = ({ habit, date, onToggle, onEdit }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const done = isDone(habit);
  const status = habitStatus(habit, date);
  const category = categoryOf(habit);
  const { tracker, prayer } = readAutoFrom(habit.autoFrom);
  const kept = doneDays(habit, date);
  const picked = habit.targetFrequency === 'custom' && habit.customDays?.length ? habit.customDays : DAY_CODES;

  return (
    <li className="bg-surface card-shadow rounded-xl p-3 sm:p-3.5 flex items-start sm:items-center gap-3 min-w-0">
      <button
        type="button"
        onClick={() => onToggle(habit)}
        aria-pressed={done}
        aria-label={habit.name}
        title={t(done ? 'habits.markNotDone' : 'habits.markDone').replace('{name}', habit.name)}
        className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center border-2 cursor-pointer transition-colors ${
          done
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : 'border-theme-strong text-transparent hover:border-emerald-600 hover:text-emerald-600 active:bg-[var(--tone-teal-bg)]'
        }`}
      >
        <Check className="w-6 h-6" strokeWidth={3} aria-hidden="true" />
      </button>

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2.5">
        <div className="flex-1 min-w-0">
          <h3 className={`text-base font-bold leading-snug break-words ${done ? 'text-muted' : 'text-primary'}`}>{habit.name}</h3>
          <p className="text-[13px] text-muted flex flex-wrap items-center gap-x-1.5">
            <span className={`inline-flex items-center gap-1 font-semibold ${status.kind === 'streak' ? 'text-[var(--tone-coral-fg)]' : 'text-secondary'}`}>
              {status.kind === 'streak' && <Flame className="w-3.5 h-3.5" aria-hidden="true" />}
              {statusText(status, t, num)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t(`habits.categories.${category}`, category)}</span>
            {tracker && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('habits.autoFromLine').replace('{x}', prayer ? t(`dashboard.salah${prayer}`, prayer) : t(`habits.autoFrom.${tracker}`))}
                </span>
              </>
            )}
          </p>
          {habit.description && <p className="text-[13px] text-muted truncate">{habit.description}</p>}
        </div>

        {/* Sunday to Saturday; the ticked ones are done. */}
        <div className="flex gap-1 min-[360px]:gap-1.5 shrink-0" aria-hidden="true">
          {weekOf(date).map((day, i) => {
            const did = kept.includes(day);
            const due = picked.includes(DAY_CODES[i]);
            return (
              <span
                key={day}
                className={`w-5 h-5 min-[360px]:w-6 min-[360px]:h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  did ? 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]' : due ? 'bg-subtle text-muted' : 'text-muted opacity-50'
                } ${day === date ? 'ring-2 ring-[var(--color-accent)]' : ''}`}
              >
                {did ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : formatLongDate(day, language, { weekday: 'narrow' })}
              </span>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onEdit(habit)}
        aria-label={t('habits.editNamed').replace('{name}', habit.name)}
        title={t('habits.editHabit')}
        className="w-11 h-11 -me-1 rounded-full shrink-0 flex items-center justify-center text-muted hover:text-primary hover:bg-subtle cursor-pointer transition-colors"
      >
        <Pencil className="w-4 h-4" aria-hidden="true" />
      </button>
    </li>
  );
};

export default HabitCard;
