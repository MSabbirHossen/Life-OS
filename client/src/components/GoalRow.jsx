import React from 'react';
import { Check, ChevronDown, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatLongDate } from '../utils/hijri';
import { goalHabits, goalPace, isReached } from '../utils/goals';
import { Bar } from './Bento';
import { pill } from './bentoStyles';

const paceText = (pace, t, num) => {
  if (pace.kind === 'late') return t('goals.paceLate');
  if (pace.kind === 'short') return t('goals.paceShort');
  if (pace.days === 1) return t('goals.paceOnce');
  if (pace.days === 7) return t('goals.paceDaily');
  return t('goals.paceWeek').replace('{n}', num(pace.days));
};

// One goal on one line: its name, finish date and progress. Opening it shows
// the habits behind it and the buttons to change it.
export const GoalRow = ({ goal, habits, today, open, onToggle, onMark, onEdit, onDelete }) => {
  const { t, language, num, percent } = useLanguage();
  const progress = goal.progressPercent || 0;
  const pace = goalPace(goal, today);
  const inTrouble = pace && pace.kind !== 'week';
  const linked = goalHabits(goal, habits, today);
  const due = linked.filter((h) => h.due || h.done);
  const doneToday = due.filter((h) => h.done).length;
  const markedDone = goal.manualProgressPercent === 100;
  const panelId = `goal-${goal._id}`;
  const barColor = isReached(goal) ? 'var(--color-success)' : 'var(--color-accent)';

  return (
    <li>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="w-full grid grid-cols-[minmax(0,1fr)_auto_1.25rem] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3.5rem_1.25rem] items-center gap-x-4 sm:gap-x-6 gap-y-3 px-4 sm:px-6 py-4 sm:py-3.5 text-start cursor-pointer focus-visible:-outline-offset-2 hover:bg-[var(--color-surface-hover)] transition-colors"
        >
          <span className="min-w-0">
            <span className="block font-heading text-lg font-bold leading-snug text-primary break-words">{goal.title}</span>
            {goal.targetDate && (
              <span className={`block text-sm font-normal ${inTrouble ? 'text-danger font-semibold' : 'text-muted'}`}>
                {t('goals.by').replace('{date}', formatLongDate(goal.targetDate.slice(0, 10), language, { day: 'numeric', month: 'short', year: 'numeric' }))}
              </span>
            )}
          </span>
          <span className="order-last sm:order-none col-span-full sm:col-span-1 text-primary">
            <Bar value={progress / 100} color={barColor} height={8} />
          </span>
          <span className="font-heading text-lg font-bold text-primary text-end">{percent(progress)}</span>
          <ChevronDown className={`w-5 h-5 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>

      {open && (
        <div id={panelId} className="px-4 sm:px-6 pb-6 pt-1 flex flex-col gap-5">
          {(linked.length > 0 || pace) && (
            <p className="text-[15px] text-secondary max-w-[65ch]">
              {linked.length > 0 && (
                <span className="font-bold text-primary">
                  {t('goals.daysDone').replace('{a}', num(goal.totalCompletedCount)).replace('{b}', num(goal.targetCompletions || 30))}{' '}
                </span>
              )}
              {pace && paceText(pace, t, num)}
            </p>
          )}

          {goal.description && <p className="text-[15px] text-secondary max-w-[65ch] whitespace-pre-line">{goal.description}</p>}

          {linked.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-sm font-semibold text-primary">
                {due.length ? t('goals.habitsToday').replace('{a}', num(doneToday)).replace('{b}', num(due.length)) : t('goals.noneToday')}
              </p>
              <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                {linked.map((h) => (
                  <li key={h.id} className={`flex items-start gap-2.5 text-[15px] ${h.due || h.done ? 'text-secondary' : 'text-muted'}`}>
                    <span
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${
                        h.done ? 'bg-emerald-600 text-white' : h.due ? 'border-2 border-theme-strong' : 'border-2 border-dashed border-theme'
                      }`}
                      aria-hidden="true"
                    >
                      {h.done && <Check className="w-3 h-3" strokeWidth={3.5} />}
                    </span>
                    <span className="min-w-0 break-words">
                      {h.name}
                      {h.done && <span className="sr-only"> ({t('goals.done')})</span>}
                      {!h.due && !h.done && <span className="sr-only"> ({t('goals.notToday')})</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-[15px] text-muted">{t('goals.noLinkedHabits')}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {(markedDone || !isReached(goal)) && (
              <button type="button" onClick={() => onMark(!markedDone)} className={`${pill.base} ${markedDone ? pill.subtle : pill.primary}`}>
                {markedDone ? <RotateCcw className="w-4 h-4" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
                {t(markedDone ? 'goals.notDoneYet' : 'goals.markDone')}
              </button>
            )}
            <button type="button" onClick={onEdit} className={`${pill.base} ${pill.subtle}`}>
              <Pencil className="w-4 h-4" aria-hidden="true" />
              {t('common.edit')}
            </button>
            <button type="button" onClick={onDelete} className={`${pill.base} text-danger hover:bg-[var(--color-danger-bg)]`}>
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              {t('common.delete')}
            </button>
          </div>
        </div>
      )}
    </li>
  );
};

export default GoalRow;
