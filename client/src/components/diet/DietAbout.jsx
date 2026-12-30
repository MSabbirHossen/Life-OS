import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { DocSource, DocStep } from '../DocParts';
import { Choices } from '../FormKit';
import { Modal } from '../Modal';

const STEPS = ['energy', 'weekly', 'protein', 'plate', 'method', 'fasting', 'notHere', 'own'];

// What each one is used for is in docs/diet-planner.md. Names of papers stay as they were published.
const SOURCES = {
  advice: [
    ['who', 'World Health Organization, 2026', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
    ['dash', 'National Heart, Lung, and Blood Institute (NHLBI)', 'https://www.nhlbi.nih.gov/education/dash-eating-plan'],
    ['floor', 'AHA/ACC/TOS guideline, 2013', 'https://pubmed.ncbi.nlm.nih.gov/24222017/'],
    ['water', 'European Food Safety Authority, 2010', 'https://doi.org/10.2903/j.efsa.2010.1459'],
    ['ramadan', 'IDF-DAR practical guidelines, 2017', 'https://pubmed.ncbi.nlm.nih.gov/28347497/'],
  ],
  studies: [
    ['rest', 'Mifflin et al., Am J Clin Nutr, 1990', 'https://pubmed.ncbi.nlm.nih.gov/2305711/'],
    ['weight', 'Sanghvi et al., Am J Clin Nutr, 2015', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4515869/'],
    ['burn', 'Careau et al., Current Biology, 2021', 'https://pubmed.ncbi.nlm.nih.gov/34453886/'],
    ['named', 'Ge et al., BMJ, 2020', 'https://pubmed.ncbi.nlm.nih.gov/32238384/'],
    ['hours', 'Semnani-Azad et al., BMJ, 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12175170/'],
    ['muscle', 'Morton et al., Br J Sports Med, 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
    ['log', 'Burke et al., J Am Diet Assoc, 2011', 'https://pubmed.ncbi.nlm.nih.gov/21185970/'],
    ['pause', 'Peos et al., Med Sci Sports Exerc, 2021', 'https://pubmed.ncbi.nlm.nih.gov/33587549/'],
  ],
};

/** How the plan is worked out, and the published advice and studies behind it. */
export const DietAbout = ({ isOpen, onClose }) => {
  const { t, num } = useLanguage();
  const [tab, setTab] = useState('rules');
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('body.howItWorks')} subtitle={t('diet.about.subtitle')} icon={BookOpen} tone="coral" size="md">
      <div className="flex flex-col gap-5">
        <Choices
          untracked as="segment" value={tab} onChange={setTab}
          options={[{ value: 'rules', label: t('diet.about.rulesTab') }, { value: 'sources', label: t('form.sourcesTab') }]}
        />
        {tab === 'rules' && (
          <ol className="flex flex-col gap-2.5">
            {STEPS.map((key, i) => <DocStep key={key} n={num(i + 1)} title={t(`diet.about.titles.${key}`)} text={t(`diet.about.${key}`)} />)}
          </ol>
        )}
        {tab === 'sources' && Object.entries(SOURCES).map(([group, list]) => (
          <section key={group} className="flex flex-col gap-2.5">
            <h3 className="text-base font-bold text-primary">{t(`diet.about.${group}`)}</h3>
            <ul className="flex flex-col gap-2.5">
              {list.map(([id, by, url]) => (
                <DocSource key={id} url={url} by={by} title={t(`diet.sources.${id}.title`)} text={t(`diet.sources.${id}.text`)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
};
