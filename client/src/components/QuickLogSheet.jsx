import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { LOG_ACTIONS } from '../config/navigation';
import { Modal } from './Modal';

// "Log something": one place to start any entry. Each action opens the page
// where that kind of entry is made. It has the look of the bottom bar.
export const QuickLogSheet = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('log.title', 'Log something')} size="sm" curved>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-1">
        {LOG_ACTIONS.map((action, index) => {
          const Icon = action.icon;
          return (
            <li key={action.id} className="log-action-in" style={{ '--order': index }}>
              <button type="button" onClick={() => go(action.path)} className="log-action">
                <span className="log-action-icon">
                  <Icon strokeWidth={2.2} aria-hidden="true" />
                </span>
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
