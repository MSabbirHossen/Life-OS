import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const POINTS = ['method', 'energy', 'weekly', 'protein', 'plate', 'fasting', 'notHere'];

// The titles of the papers stay as they were published.
const SOURCES = [
  ['World Health Organization: healthy diet (2026)', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
  ['NHLBI: DASH eating plan (2026)', 'https://www.nhlbi.nih.gov/education/dash-eating-plan'],
  ['Semnani-Azad et al. (2025): intermittent fasting and weight, BMJ', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12175170/'],
  ['Ge et al. (2020): comparison of named diets, BMJ', 'https://pubmed.ncbi.nlm.nih.gov/32238384/'],
  ['Mifflin et al. (1990): resting energy expenditure', 'https://pubmed.ncbi.nlm.nih.gov/2305711/'],
  ['Sanghvi et al. (2015): energy intake from repeated weights', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4515869/'],
  ['Careau et al. (2021): energy compensation', 'https://pubmed.ncbi.nlm.nih.gov/34453886/'],
  ['Burke et al. (2011): self-monitoring in weight loss', 'https://pubmed.ncbi.nlm.nih.gov/21185970/'],
  ['Helms et al. (2014): losing fat and keeping muscle', 'https://pubmed.ncbi.nlm.nih.gov/24864135/'],
  ['Morton et al. (2018): protein and strength training', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
  ['Diabetes and Ramadan: practical guidelines (IDF-DAR)', 'https://pubmed.ncbi.nlm.nih.gov/28347497/'],
];

export const DietAbout = () => {
  const { t } = useLanguage();
  return (
    <details className="form-more">
      <summary>
        {t('planner.about.title')}
        <ChevronDown className="w-4 h-4" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pt-4 text-sm text-secondary max-w-2xl">
        {POINTS.map((p) => <p key={p}>{t(`diet.about.${p}`)}</p>)}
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
