import React from 'react';
import { Check, ChevronDown, Dumbbell, Utensils } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatDuration, formatLongDate } from '../../utils/hijri';
import { between, dayTypeKey, fill } from '../../utils/plannerView';
import { Badge } from '../Badge';

const Row = ({ icon: Icon, children }) => (
  <span className="flex items-center gap-1.5 text-[13px] text-muted">
    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    <span>{children}</span>
  </span>
);

/** One day of the plan: closed it says what to do and to eat, open it shows both in full (`children`). */
export const DayCard = ({ date, workout, food, hasMeals, today, open, onToggle, children }) => {
  const { t, language, num, qty } = useLanguage();
  const status = workout?.status;
  const trained = status === 'done';
  const missed = status === 'planned' && date < today;
  const all = (!workout || trained) && (!food || food.meals.every((m) => m.eaten));

  return (
    <li className="bg-surface card-shadow rounded-xl">
      <button type="button" aria-expanded={open} onClick={onToggle} className="w-full flex items-center gap-3 p-3.5 sm:p-4 text-start cursor-pointer rounded-xl">
        <span className={`w-12 h-12 rounded-2xl shrink-0 flex flex-col items-center justify-center ${all ? 'bg-emerald-600 text-white' : 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]'}`} aria-hidden="true">
          {all ? <Check className="w-6 h-6" strokeWidth={3} /> : <span className="font-heading text-lg font-extrabold leading-none">{num(Number(date.slice(8)))}</span>}
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[15px] font-bold text-primary leading-snug">{formatLongDate(date, language, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
          {workout ? (
            <Row icon={Dumbbell}>
              {t(`planner.types.${dayTypeKey(workout.type)}`)}
              {between(language)}
              {formatDuration(workout.minutes, language)}
            </Row>
          ) : (
            hasMeals && <Row icon={Dumbbell}>{t('planner.day.restDay')}</Row>
          )}
          {food && (
            <Row icon={Utensils}>
              {qty(food.kcal, 'kcal')}
              {between(language)}
              {food.eaten ? fill(t('diet.day.eaten'), { a: qty(food.eaten.kcal, 'kcal') }) : fill(t('diet.day.protein'), { n: qty(food.protein, 'g') })}
            </Row>
          )}
        </span>
        <span className="flex flex-col items-end gap-1">
          {date === today && <Badge variant="primary" size="sm">{t('common.today')}</Badge>}
          {food?.fasting && <Badge variant="teal" size="sm">{t('diet.day.fasting')}</Badge>}
          {(trained || missed || status === 'skipped') && (
            <Badge variant={trained ? 'teal' : 'neutral'} size="sm">{t(`planner.day.${trained ? 'done' : missed ? 'missed' : 'skipped'}`)}</Badge>
          )}
        </span>
        <ChevronDown className={`w-5 h-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <div className="px-3.5 sm:px-4 pb-4 flex flex-col gap-4">{children}</div>}
    </li>
  );
};
