import React from 'react';
import { Logo } from './Logo';
import { useLanguage } from '../context/LanguageContext';

// The mark stands alone here, so it is drawn larger than the shared logo sizes.
const MARK_SIZES = { sm: 40, md: 56, lg: 72, xl: 96 };

/**
 * Loading screen, full-screen or inside a page.
 * 
 * @param {Object} props
 * @param {boolean} [props.fullScreen=true] - When true, takes up entire viewport; when false, fills parent container
 * @param {string} [props.message] - Defaults to a translated "Loading..."
 * @param {string} [props.subMessage] - Secondary hint
 * @param {'sm'|'md'|'lg'|'xl'} [props.size='lg'] - Mark size
 * @param {string} [props.className=''] - Extra classes
 */
export const LoadingScreen = ({
  fullScreen = true,
  message,
  subMessage,
  size = 'lg',
  className = '',
}) => {
  const { t } = useLanguage();
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-50 min-h-screen bg-[var(--color-bg)] flex items-center justify-center'
    : 'w-full py-16 flex items-center justify-center';

  return (
    <div className={`${containerClasses} ${className}`} role="status" aria-live="polite">
      <div className="loader-reveal flex flex-col items-center text-center px-4 max-w-sm">
        <Logo size={MARK_SIZES[size] || MARK_SIZES.lg} variant="color" loading />
        <p className="mt-5 text-sm font-semibold text-secondary">
          {message || t('common.loading', 'Loading...')}
        </p>
        {subMessage && <p className="mt-1 text-sm text-muted">{subMessage}</p>}
      </div>
    </div>
  );
};

export default LoadingScreen;
