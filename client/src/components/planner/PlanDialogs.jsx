import React from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { Tile } from '../Bento';
import { pill } from '../bentoStyles';
import { CheckInModal } from './CheckInModal';
import { PlanForm } from './PlanForm';

/** The form and the check-in, the same on the workout page and the diet page. `plan` comes from usePlan. */
export const PlanDialogs = ({ plan }) => (
  <>
    <PlanForm
      isOpen={Boolean(plan.form)} onClose={plan.closeForm} answers={plan.answers} active={Boolean(plan.workout.plan)}
      meals={plan.form?.meals} hadMeals={Boolean(plan.diet.plan)} known={plan.known} onSave={plan.save}
    />
    <CheckInModal isOpen={plan.checkIn} onClose={() => plan.setCheckIn(false)} meals={Boolean(plan.diet.plan)} workouts={Boolean(plan.workout.plan)} onSave={plan.planNext} />
  </>
);

export const CheckInTile = ({ plan, className }) => {
  const { t } = useLanguage();
  return (
    <Tile tone="coral" title={t('planner.checkIn.tile')} className={className}>
      <p className="text-[15px]">{t(plan.diet.plan ? 'planner.checkIn.tileBoth' : 'planner.checkIn.tileText')}</p>
      <button type="button" onClick={() => plan.setCheckIn(true)} className={`${pill.base} ${pill.primary} self-start mt-auto`}>
        <CalendarCheck className="w-4 h-4" aria-hidden="true" />
        {t('planner.checkIn.button')}
      </button>
    </Tile>
  );
};
