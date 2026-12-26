import React, { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ACTIVITY_MULTIPLIERS, DOCUMENTATION_LINKS } from '../utils/calorieCalculator';
import { formatNumber } from '../utils/hijri';
import { Choices } from './FormKit';
import { Modal } from './Modal';

const MACROS = [
  { id: 'protein', kcal: 4, tone: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]' },
  { id: 'carbs', kcal: 4, tone: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]' },
  { id: 'fat', kcal: 9, tone: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]' },
];

const Step = ({ n, title, text, children }) => (
  <li className="p-4 rounded-[20px] bg-subtle flex gap-3">
    <span className="w-7 h-7 shrink-0 rounded-full bg-accent text-[var(--color-on-accent)] text-sm font-bold flex items-center justify-center" aria-hidden="true">{n}</span>
    <div className="min-w-0 flex-1">
      <h3 className="text-base font-bold text-primary">{title}</h3>
      <p className="text-sm text-secondary mt-1">{text}</p>
      {children}
    </div>
  </li>
);

export const MacroDocumentationModal = ({ isOpen, onClose }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const doc = (key) => t(`macroCard.docs.${key}`);
  const [tab, setTab] = useState('macros');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('macroCard.scienceDocs')} subtitle={doc('subtitle')} icon={BookOpen} tone="coral" size="md">
      <div className="flex flex-col gap-5">
        <Choices
          untracked
          as="segment"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'macros', label: t('form.macros') },
            { value: 'calories', label: t('form.caloriesTab') },
            { value: 'sources', label: t('form.sourcesTab') },
          ]}
        />

        {tab === 'macros' && (
          <>
            <p className="text-sm text-secondary">{doc('perGramText')}</p>
            <ul className="flex flex-col gap-2.5">
              {MACROS.map(({ id, kcal, tone }) => (
                <li key={id} className={`p-4 rounded-[20px] ${tone}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-base font-bold">{t(`calories.${id}`)}</h3>
                    <span className="text-sm font-bold whitespace-nowrap">{num(kcal)} kcal / g</span>
                  </div>
                  <p className="text-sm mt-1">{doc(`${id}Text`)}</p>
                  <p className="text-[13px] mt-1.5">{doc(`${id}Foods`)}</p>
                </li>
              ))}
            </ul>
            <p className="p-4 rounded-[20px] bg-subtle text-sm text-primary">
              <strong className="block mb-1">{doc('total')}</strong>
              {MACROS.map(({ id, kcal }) => `${t(`calories.${id}`)} × ${num(kcal)}`).join(' + ')}
            </p>
          </>
        )}

        {tab === 'calories' && (
          <ol className="flex flex-col gap-2.5">
            <Step n={num(1)} title={t('calculatorModal.bmr')} text={doc('atRest')}>
              <dl className="mt-3 text-sm text-primary flex flex-col gap-1.5">
                {[['men', '+ 5'], ['women', '− 161']].map(([who, end]) => (
                  <div key={who} className="flex flex-wrap gap-x-2">
                    <dt className="font-bold">{doc(who)}</dt>
                    <dd dir="ltr">{doc('formula')} {end}</dd>
                  </div>
                ))}
              </dl>
            </Step>
            <Step n={num(2)} title={t('calculatorModal.tdee')} text={doc('inADay')}>
              <dl className="mt-3 text-sm text-primary flex flex-col gap-1.5">
                {ACTIVITY_MULTIPLIERS.map(({ id, multiplier }) => (
                  <div key={id} className="flex justify-between gap-3">
                    <dt>{t(`calculatorModal.levels.${id}.0`)}</dt>
                    <dd className="font-bold">× {num(multiplier)}</dd>
                  </div>
                ))}
              </dl>
            </Step>
            <Step n={num(3)} title={doc('forGoal')} text={doc('forGoalText')} />
          </ol>
        )}

        {tab === 'sources' && (
          <ul className="flex flex-col gap-2.5">
            {DOCUMENTATION_LINKS.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noopener noreferrer" lang="en" dir="ltr" className="flex items-start gap-3 p-4 rounded-[20px] bg-subtle hover:bg-[var(--color-surface-active)] transition-colors">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-primary">{source.title}</span>
                    <span className="block text-sm text-secondary mt-1">{source.summary}</span>
                    <span className="block text-[13px] text-muted mt-1.5">{source.organization}</span>
                  </span>
                  <ArrowUpRight className="w-5 h-5 shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default MacroDocumentationModal;
