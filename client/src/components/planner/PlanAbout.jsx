import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const POINTS = ['sets', 'weights', 'easy', 'weight', 'dumbbells', 'care'];

// The titles of the papers stay as they were published.
const SOURCES = [
  ['American College of Sports Medicine: resistance training guidelines (2026)', 'https://acsm.org/resistance-training-guidelines-update-2026/'],
  ['World Health Organization: physical activity', 'https://www.who.int/news-room/fact-sheets/detail/physical-activity'],
  ['Pelland et al.: weekly sets, frequency, muscle and strength', 'https://sportrxiv.org/index.php/server/preprint/view/460'],
  ['Bell et al. (2023): easy weeks in strength training', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/'],
  ['Jayedi et al. (2024): cardio and weight loss', 'https://pubmed.ncbi.nlm.nih.gov/39724371/'],
  ['Helms et al. (2014): losing fat and keeping muscle', 'https://pubmed.ncbi.nlm.nih.gov/24864135/'],
  ['Iraki et al. (2019): gaining weight for muscle', 'https://pubmed.ncbi.nlm.nih.gov/31247944/'],
  ['Morton et al. (2018): protein and strength training', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
];

export const PlanAbout = () => {
  const { t } = useLanguage();
  return (
    <details className="form-more">
      <summary>
        {t('planner.about.title')}
        <ChevronDown className="w-4 h-4" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pt-4 text-sm text-secondary max-w-2xl">
        {POINTS.map((p) => <p key={p}>{t(`planner.about.${p}`)}</p>)}
        <h3 className="text-sm font-bold text-primary">{t('planner.about.sources')}</h3>
        <ul lang="en" dir="ltr" className="m-0 ps-5 list-disc flex flex-col gap-1.5 text-[13px]">
          {SOURCES.map(([title, url]) => (
            <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="underline">{title}</a></li>
          ))}
        </ul>
      </div>
    </details>
  );
};
