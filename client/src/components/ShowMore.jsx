import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatNumber } from '../utils/hijri';

// Under a long list: loads the next few entries, and says how many are left.
export const ShowMore = ({ total, visible, onMore }) => {
  const { t, language } = useLanguage();
  if (total <= visible) return null;
  return (
    <button
      type="button"
      onClick={onMore}
      className="mt-3 w-full h-11 rounded-2xl bg-subtle text-primary text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--color-surface-active)] transition-colors"
    >
      <ChevronDown className="w-4 h-4" aria-hidden="true" />
      {t('common.showMore', 'Show more ({n} left)').replace('{n}', formatNumber(total - visible, language))}
    </button>
  );
};

export default ShowMore;
