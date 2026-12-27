import React from 'react';
import { Dumbbell } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { exerciseWords } from '../i18n/names';
import { Thumb, PhotoCredit } from './FoodInfo';

export const ExerciseThumb = (props) => <Thumb icon={Dumbbell} {...props} />;

/** What the chosen exercise trains, what it needs, and where its calorie value and photo come from. */
export const ExerciseDetails = ({ exercise }) => {
  const { t, language } = useLanguage();
  const { muscles, alsoWorks = [], equipment, photo, met } = exercise;
  const line = (key, words) => t(`exerciseInfo.${key}`).replace('{x}', exerciseWords(language, words));
  return (
    <div className="flex items-start gap-3">
      <ExerciseThumb photo={photo} size="lg" />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-primary">{line('works', muscles)}</p>
        {alsoWorks.length > 0 && <p className="text-[13px] text-secondary">{line('alsoWorks', alsoWorks)}</p>}
        <p className="text-[13px] text-secondary">
          {equipment === 'none' ? t('exerciseInfo.noEquipment') : line('equipment', [equipment])}
        </p>
        <div className="text-xs text-muted space-y-0.5">
          {met && <p>{t('exerciseInfo.source')}</p>}
          {photo?.drawing ? <p>{t('exerciseInfo.drawing')}</p> : <PhotoCredit photo={photo} label={t('exerciseInfo.photoBy')} />}
        </div>
      </div>
    </div>
  );
};
