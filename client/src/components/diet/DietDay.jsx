import React from 'react';
import { ArrowLeftRight, Check, ChevronDown, ExternalLink, Undo2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatLongDate } from '../../utils/hijri';
import { between, fill } from '../../utils/plannerView';
import { recipeUrl } from '../../utils/recipeLink';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { FoodThumb } from '../FoodInfo';
import { useAmount } from './dietText';

/** One day of the plan: closed it says how much there is to eat, open every meal. */
export const DietDay = ({ day, today, open, onToggle, canChange, canSwap, busy, onEat, onSwap }) => {
  const { t, language, num, qty, name } = useLanguage();
  const amount = useAmount();
  const all = day.meals.every((m) => m.eaten);

  return (
    <li className="bg-surface card-shadow rounded-xl">
      <button type="button" aria-expanded={open} onClick={onToggle} className="w-full flex items-center gap-3 p-3.5 sm:p-4 text-start cursor-pointer rounded-xl">
        <span className={`w-12 h-12 rounded-2xl shrink-0 flex flex-col items-center justify-center ${all ? 'bg-emerald-600 text-white' : 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]'}`} aria-hidden="true">
          {all ? <Check className="w-6 h-6" strokeWidth={3} /> : <span className="font-heading text-lg font-extrabold leading-none">{num(Number(day.date.slice(8)))}</span>}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-bold text-primary leading-snug">{formatLongDate(day.date, language, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
          <span className="block text-[13px] text-muted">
            {qty(day.kcal, 'kcal')}
            {between(language)}
            {fill(t('diet.day.protein'), { n: qty(day.protein, 'g') })}
          </span>
          {day.eaten && <span className="block text-[13px] text-muted">{fill(t('diet.day.eaten'), { a: qty(day.eaten.kcal, 'kcal') })}</span>}
        </span>
        <span className="flex flex-col items-end gap-1">
          {day.date === today && <Badge variant="primary" size="sm">{t('common.today')}</Badge>}
          {day.trains && <Badge variant="neutral" size="sm">{t('diet.day.trains')}</Badge>}
          {day.fasting && <Badge variant="teal" size="sm">{t('diet.day.fasting')}</Badge>}
        </span>
        <ChevronDown className={`w-5 h-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="px-3.5 sm:px-4 pb-4 flex flex-col gap-5">
          {day.meals.map((meal) => (
            <section key={meal.slot} className="flex flex-col gap-2 border-t border-theme pt-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-bold text-primary">
                  {t(`diet.meals.${meal.slot}`)}
                  <span className="font-normal text-[13px] text-muted">
                    {between(language)}
                    {qty(meal.lines.reduce((sum, l) => sum + l.kcal, 0), 'kcal')}
                  </span>
                </h3>
                {canChange && day.date <= today && (
                  <Button variant={meal.eaten ? 'ghost' : 'secondary'} size="sm" disabled={busy} onClick={() => onEat(day, meal)}>
                    {meal.eaten ? <Undo2 className="w-4 h-4" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
                    {t(meal.eaten ? 'planner.day.undo' : 'diet.day.eat')}
                  </Button>
                )}
              </div>
              <ul className="m-0 p-0 list-none flex flex-col gap-1">
                {meal.lines.map((line) => {
                  const recipe = recipeUrl(line, name(line.name), t('diet.day.recipeSearch'));
                  return (
                    <li key={line.slot} className={`flex items-center gap-3 py-1 ${meal.eaten ? 'opacity-60' : ''}`}>
                      <FoodThumb photo={line.photo} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-primary leading-snug">{name(line.name)}</span>
                        <span className="block text-[13px] text-muted">
                          {amount(line.amount, line.unit)}
                          {between(language)}
                          {qty(line.kcal, 'kcal')}
                        </span>
                      </span>
                      {recipe && (
                        <a href={recipe} target="_blank" rel="noopener noreferrer" aria-label={fill(t('diet.day.recipeLabel'), { x: name(line.name) })} className="shrink-0 min-h-11 px-1 inline-flex items-center gap-1 text-[13px] text-secondary underline">
                          {t('diet.day.recipe')}
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {canSwap && !meal.eaten && line.swaps?.length > 0 && (
                        <button type="button" onClick={() => onSwap(day, line)} className="icon-btn" title={fill(t('planner.day.swap'), { x: name(line.name) })} aria-label={fill(t('planner.day.swap'), { x: name(line.name) })}>
                          <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <p className="text-[13px] text-muted">
            {fill(t('diet.day.total'), { p: qty(day.protein, 'g'), c: qty(day.carbs, 'g'), f: qty(day.fat, 'g'), v: qty(day.produce, 'g') })}
          </p>
        </div>
      )}
    </li>
  );
};
