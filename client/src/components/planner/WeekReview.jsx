import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { camel, fill } from '../../utils/plannerView';
import { comma } from '../../utils/locale';
import { Card } from '../Card';
import { useLineText } from './useLineText';

const FEW = 4;

/** What last week changed about this one. */
export const WeekReview = ({ review }) => {
  const { t, num, name, language } = useLanguage();
  const units = useWeightUnit();
  const { seconds } = useLineText();
  const [all, setAll] = useState(false);
  if (!review) return null;

  const changed = review.changes.filter((c) => c.code !== 'same');
  const same = review.changes.length - changed.length;
  const write = (c) => {
    const inWeight = ['heavier', 'lighter'].includes(c.code);
    const value = (kg, reps) => (inWeight ? units.weight(kg) : c.timed ? seconds(reps) : num(reps));
    return fill(t(`planner.changes.${c.code}`), {
      x: name(c.name), y: c.toName && name(c.toName), a: value(c.fromKg, c.fromReps), b: value(c.toKg, c.toReps),
    });
  };

  return (
    <Card title={t('planner.review.title')} icon={Sparkles}>
      <div className="flex flex-col gap-3 text-sm text-secondary">
        <p className="text-[15px] font-semibold text-primary">{t(`planner.decisions.${review.decision}`)}</p>
        <p>{fill(t('planner.review.did'), { a: num(review.done), b: num(review.planned) })}</p>
        {review.notes.map((n) => (
          <p key={n.code}>
            {fill(t(`planner.notes.${n.code}`), { x: (n.areas || []).map((a) => t(`planner.areas.${camel(a)}`)).join(comma(language)) })}
          </p>
        ))}
        {changed.length > 0 && (
          <ul className="m-0 ps-5 list-disc flex flex-col gap-1.5">
            {(all ? changed : changed.slice(0, FEW)).map((c) => <li key={c.name}>{write(c)}</li>)}
          </ul>
        )}
        {changed.length > FEW && !all && (
          <button type="button" onClick={() => setAll(true)} className="self-start min-h-9 text-[13px] font-semibold text-accent cursor-pointer">
            {t('planner.review.more')}
          </button>
        )}
        {same > 0 && <p className="text-[13px] text-muted">{fill(t('planner.review.same'), { n: num(same) })}</p>}
      </div>
    </Card>
  );
};
