import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { LOG_ACTIONS } from '../config/navigation';
import { Modal } from './Modal';

const TONES = {
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

// "Log something": one place to start any entry. Each action opens the page
// where that kind of entry is made.
export const QuickLogSheet = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('log.title', 'Log something')} size="sm">
      <ul className="grid grid-cols-3 gap-2.5">
        {LOG_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.id}>
              <button
                type="button"
                onClick={() => go(action.path)}
                className={`w-full h-full min-h-24 px-2 py-4 rounded-[20px] flex flex-col items-center justify-center gap-2.5 text-[13px] font-semibold cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${TONES[action.tone]}`}
              >
                <Icon className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
                {t(action.labelKey, action.fallback)}
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
};

export default QuickLogSheet;
