import React from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { fill } from '../../utils/plannerView';
import { Card } from '../Card';

/** What last week's meals, workouts and weight changed about this one. */
export const DietReview = ({ review }) => {
  const { t, num, qty } = useLanguage();
  const units = useWeightUnit();
  if (!review) return null;
  const kcal = (n) => qty(n, 'kcal');
  const facts = [
    ['food', review.kcal === null ? t('diet.review.noFood') : fill(t('diet.review.foodText'), { a: kcal(review.kcal), b: kcal(review.kcalTarget), n: num(review.logged) })],
    review.protein !== null && ['protein', fill(t('diet.review.of'), { a: qty(review.protein, 'g'), b: qty(review.proteinTarget, 'g') })],
    ['workouts', review.trainPlanned ? fill(t('diet.review.workoutsText'), { a: num(review.trained), b: num(review.trainPlanned), c: kcal(review.burned) }) : fill(t('diet.review.workoutsFree'), { a: num(review.trained), c: kcal(review.burned) })],
    review.weightKg && ['weight', units.weight(review.weightKg)],
  ].filter(Boolean);
  return (
    <Card title={t('planner.review.title')} icon={Sparkles}>
      <div className="flex flex-col gap-4 text-sm text-secondary">
        <p className="text-[15px] font-semibold text-primary">
          {fill(t(`diet.decisions.${review.decision}`), { n: kcal(Math.abs(review.change)), x: kcal(review.kcalNext) })}
        </p>
        <dl className="m-0 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {facts.map(([key, text]) => (
            <div key={key}>
              <dt className="text-[13px] text-muted">{t(`diet.review.${key}`)}</dt>
              <dd className="m-0 font-semibold text-primary">{text}</dd>
            </div>
          ))}
        </dl>
        {review.notes.length > 0 && (
          <ul className="m-0 ps-5 list-disc flex flex-col gap-1.5">
            {review.notes.map((n) => <li key={n}>{t(`diet.notes.${n}`)}</li>)}
          </ul>
        )}
      </div>
    </Card>
  );
};
