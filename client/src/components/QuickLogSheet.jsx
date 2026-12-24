import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useBackHandler } from '../hooks/useBackHandler';
import { LOG_ACTIONS } from '../config/navigation';

const TONES = {
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

// "Log something": one place to start any entry. Each action opens the page
// where that kind of entry is made. A bottom sheet on phones, a dialog on
// wider screens.
export const QuickLogSheet = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  useBackHandler(isOpen, onClose);

  if (!isOpen) return null;

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[rgb(29_26_46/0.45)]" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-log-title"
        className="quick-log-sheet w-full sm:max-w-md bg-bg rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-6 sm:p-6 flex flex-col gap-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden="true" className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--color-border)] self-center" />
        <div className="flex items-center justify-between gap-3">
          <h2 id="quick-log-title" className="text-2xl font-extrabold tracking-tight text-primary">
            {t('log.title', 'Log something')}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-2xl bg-surface text-primary flex items-center justify-center cursor-pointer hover:bg-subtle transition-colors"
            aria-label={t('common.close', 'Close')}
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <ul className="grid grid-cols-3 gap-x-2 gap-y-4">
          {LOG_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <li key={action.id}>
                <button
                  type="button"
                  onClick={() => go(action.path)}
                  className="w-full flex flex-col items-center gap-2 text-primary text-[13px] font-semibold cursor-pointer group"
                >
                  <span
                    className={`w-[60px] h-[60px] rounded-[20px] flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95 ${TONES[action.tone]}`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  {t(action.labelKey, action.fallback)}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

export default QuickLogSheet;
