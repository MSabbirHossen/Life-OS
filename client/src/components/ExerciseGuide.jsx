import React, { useEffect, useId, useState } from 'react';
import { ChevronDown, Wind, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Part = ({ title, children }) => (
  <section>
    <h5 className="text-sm font-bold text-primary mb-1.5">{title}</h5>
    {children}
  </section>
);

const Guide = ({ guide }) => {
  const { t, num } = useLanguage();
  return (
    <>
      <Part title={t('exerciseGuide.steps')}>
        <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
          {guide.steps.map((step, i) => (
            <li key={step} className="flex gap-2.5">
              <span className="w-5 shrink-0 font-bold text-primary" aria-hidden="true">{num(i + 1)}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Part>
      <Part title={t('exerciseGuide.body')}>
        <dl className="m-0 flex flex-col gap-1.5">
          {guide.body.map(({ part, text }) => (
            <div key={part} className="grid grid-cols-[5.5rem_1fr] gap-2.5">
              <dt className="font-semibold text-primary">{t(`exerciseGuide.${part}`)}</dt>
              <dd className="m-0">{text}</dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part title={t('exerciseGuide.breathing')}>
        <p className="flex gap-2.5">
          <Wind className="w-5 h-5 shrink-0 text-[var(--tone-teal-fg)]" aria-hidden="true" />
          <span>{guide.breathing}</span>
        </p>
      </Part>
      <Part title={t('exerciseGuide.avoid')}>
        <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
          {guide.avoid.map((text) => (
            <li key={text} className="flex gap-2.5">
              <X className="w-5 h-5 shrink-0 text-[var(--tone-coral-fg)]" aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </Part>
      <p className="text-[13px] text-muted">{t('exerciseGuide.stop')}</p>
    </>
  );
};

/** "How to do it": opens under an exercise. The texts are only fetched when first opened. */
export const ExerciseGuide = ({ id, name }) => {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState(null);
  const [failed, setFailed] = useState(false);
  const panel = useId();

  useEffect(() => {
    if (!open || find) return undefined;
    let here = true;
    import('../i18n/exerciseGuides').then(
      (m) => here && setFind(() => m.guideFor),
      () => here && setFailed(true),
    );
    return () => { here = false; };
  }, [open, find]);

  const guide = find?.(id, language);
  if (find && !guide) return null;

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        aria-label={`${t('exerciseGuide.title')}: ${name}`}
        onClick={() => {
          setFailed(false);
          setOpen(!open);
        }}
        className="min-h-11 flex items-center gap-1.5 text-sm font-semibold text-primary cursor-pointer"
      >
        {t(open ? 'exerciseGuide.close' : 'exerciseGuide.title')}
        <ChevronDown className={`w-4 h-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id={panel} hidden={!open} aria-live="polite">
        {open && (guide || failed) && (
          <div className="rounded-[18px] bg-subtle p-3.5 sm:p-4 flex flex-col gap-4 text-sm text-secondary leading-relaxed">
            {guide ? <Guide guide={guide} /> : <p>{t('exerciseGuide.failed')}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
