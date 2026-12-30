import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/** Always on the page and in the form: what this plan is, and who must not follow it. */
export const DietCaution = () => {
  const { t } = useLanguage();
  return (
    <aside role="note" aria-label={t('diet.caution.title')} className="flex gap-3 p-4 rounded-lg bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]">
      <ShieldAlert className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1 text-sm min-w-0">
        <strong className="text-[15px]">{t('diet.caution.title')}</strong>
        <p>{t('diet.caution.doctor')}</p>
        <p>{t('diet.caution.rules')}</p>
      </div>
    </aside>
  );
};
