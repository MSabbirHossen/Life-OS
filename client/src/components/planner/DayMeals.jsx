import React from 'react';
import { ArrowLeftRight, Check, ExternalLink, Undo2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { between, fill } from '../../utils/plannerView';
import { recipeUrl } from '../../utils/recipeLink';
import { Button } from '../Button';
import { FoodThumb } from '../FoodInfo';
import { useAmount } from '../diet/dietText';

/** What there is to eat on one day of the plan. */
export const DayMeals = ({ day, today, canChange, canSwap, busy, onEat, onSwap }) => {
  const { t, language, qty, name } = useLanguage();
  const amount = useAmount();
  return (
    <>
      {day.meals.map((meal) => (
        <section key={meal.slot} className="flex flex-col gap-2 border-t border-theme pt-4 first:border-0 first:pt-0">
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
                <li key={line.slot} className={`flex items-center gap-3 py-2 ${meal.eaten ? 'opacity-60' : ''}`}>
                  <FoodThumb photo={line.photo} size="md" />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-[15px] font-bold text-primary leading-snug">{name(line.name)}</h4>
                    <p className="text-sm font-semibold text-secondary">{amount(line.amount, line.unit)}</p>
                    <p className="text-[13px] text-muted">{qty(line.kcal, 'kcal')}</p>
                  </div>
                  {recipe && (
                    <a href={recipe} target="_blank" rel="noopener noreferrer" aria-label={fill(t('diet.day.recipeLabel'), { x: name(line.name) })} className="shrink-0 min-h-11 px-1 inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
                      {t('diet.day.recipe')}
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {canSwap && !meal.eaten && line.swaps?.length > 0 && (
                    <button type="button" onClick={() => onSwap(line)} className="icon-btn" title={fill(t('planner.day.swap'), { x: name(line.name) })} aria-label={fill(t('planner.day.swap'), { x: name(line.name) })}>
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
    </>
  );
};
