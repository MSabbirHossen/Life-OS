import React from 'react';
import { BookOpen, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { pill } from '../bentoStyles';

/** Always on the page and in the form: what this plan is, and who must not follow it. `onAbout` opens the rules and their sources. */
export const DietCaution = ({ onAbout }) => {
  const { t } = useLanguage();
  return (
    <aside role="note" aria-label={t('diet.caution.title')} className="flex gap-3 p-4 rounded-xl bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]">
      <ShieldAlert className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1 text-sm min-w-0">
        <strong className="text-[15px]">{t('diet.caution.title')}</strong>
        <p>{t('diet.caution.doctor')}</p>
        <p>{t('diet.caution.rules')}</p>
        {onAbout && (
          <button type="button" onClick={onAbout} className={`${pill.base} ${pill.surface} self-start mt-2`}>
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            {t('body.howItWorks')}
          </button>
        )}
      </div>
    </aside>
  );
};
