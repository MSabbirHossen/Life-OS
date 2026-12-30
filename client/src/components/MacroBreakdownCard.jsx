import React from 'react';
import { Bar, Meta, Tile } from './Bento';
import { computeMacroProgress } from '../utils/calorieCalculator';
import { useLanguage } from '../context/LanguageContext';

const COLORS = { protein: 'var(--color-accent)', carbs: 'var(--color-success)', fat: 'var(--color-warning)' };

// Protein, carbs and fat of the day against their goals.
export const MacroBreakdownCard = ({ summary = {}, macroTargets = null, className = '' }) => {
  const { t, num, qty } = useLanguage();
  const progress = computeMacroProgress({
    caloriesConsumed: summary.caloriesConsumed || 0,
    calorieBudget: summary.dailyCalorieGoal || 2000,
    proteinTaken: summary.totalProtein || 0,
    carbsTaken: summary.totalCarbs || 0,
    fatTaken: summary.totalFat || 0,
    macroTargets,
  });

  return (
    <Tile title={t('macroCard.title')} className={className}>
      <ul className="m-0 p-0 list-none flex flex-col gap-4">
        {Object.entries(COLORS).map(([id, color]) => {
          const { taken, target, remaining, over } = progress[id];
          return (
            <li key={id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-bold">{t(`calories.${id}`)}</span>
                <span className="flex items-baseline gap-1.5">
                  <span className="font-heading text-xl font-extrabold">{num(taken)}</span>
                  <Meta className="text-muted">/ {qty(target, 'g')}</Meta>
                </span>
              </div>
              <Bar value={target ? taken / target : 0} color={color} label={t(`calories.${id}`)} />
              <Meta className="text-muted">
                {over > 0
                  ? t('macroCard.over').replace('{n}', qty(over, 'g'))
                  : remaining > 0
                  ? t('study.left').replace('{n}', qty(remaining, 'g'))
                  : t('macroCard.reached')}
              </Meta>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
};

export default MacroBreakdownCard;
