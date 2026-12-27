import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const Card = ({
  children,
  className = '',
  title,
  subtitle,
  icon: Icon,
  action,
  bottomAction,
  bottomMeta,
  hover = false,
  badge,
  noPadding = false,
  onClick,
  allowBlur = false,
  isBlurred: controlledBlurred,
  onToggleBlur,
}) => {
  const { t } = useLanguage();
  const [internalBlurred, setInternalBlurred] = useState(false);
  const isBlurred = controlledBlurred !== undefined ? controlledBlurred : internalBlurred;

  const handleToggleBlur = (e) => {
    e?.stopPropagation?.();
    if (onToggleBlur) {
      onToggleBlur(!isBlurred);
    } else {
      setInternalBlurred(!internalBlurred);
    }
  };

  const handleClick = (e) => {
    if (onClick) {
      const target = e.target;
      if (
        target.closest('button') ||
        target.closest('a') ||
        target.closest('input') ||
        target.closest('select') ||
        target.closest('textarea')
      ) {
        return;
      }
      onClick(e);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`relative group bg-surface rounded-[28px] card-shadow flex flex-col transition-all duration-200 ${
        hover || onClick ? 'hover:shadow-md' : ''
      } ${onClick ? 'cursor-pointer' : ''} ${noPadding ? '' : 'p-5 sm:p-6'} ${className}`}
    >
      <div className="flex-1 min-w-0 flex flex-col">
        {(title || action || Icon || badge || allowBlur) && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mb-4 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 basis-[11rem]">
              {Icon && (
                <div className="w-10 h-10 rounded-2xl bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                  {title && (
                    <h3 className="text-lg font-bold text-primary leading-tight">
                      {title}
                    </h3>
                  )}
                  {badge && <span className="shrink-0">{badge}</span>}
                </div>
                {subtitle && <p className="text-sm text-muted mt-0.5 line-clamp-2">{subtitle}</p>}
              </div>
            </div>
            {(action || allowBlur) && (
              <div className="max-w-full flex items-center gap-1.5 sm:gap-2">
                {action}
                {allowBlur && (
                  <button
                    type="button"
                    onClick={handleToggleBlur}
                    className={`w-8 h-8 rounded-full border transition-all duration-200 cursor-pointer flex items-center justify-center shrink-0 ${
                      isBlurred
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25 shadow-xs'
                        : 'text-secondary hover:text-primary hover:bg-subtle border-transparent hover:border-theme'
                    }`}
                    title={isBlurred ? t('today.unblur') : t('today.blur')}
                    aria-label={isBlurred ? t('today.unblur') : t('today.blur')}
                  >
                    {isBlurred ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <div className="relative flex-1 min-w-0 flex flex-col">
          <div
            className={`flex-1 min-w-0 flex flex-col transition-all duration-200 ${
              isBlurred ? 'filter blur-md select-none opacity-30 pointer-events-none' : ''
            }`}
          >
            {children}
          </div>
          {isBlurred && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                handleToggleBlur(e);
              }}
              className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer bg-surface/20 backdrop-blur-[2px] rounded-xl hover:bg-surface/30 transition-all group/blur"
              title={t('common.tapToShow')}
            >
              <span className="px-3 py-1.5 rounded-xl bg-surface/90 border border-theme text-xs font-bold text-secondary shadow-md flex items-center gap-1.5 group-hover/blur:text-primary group-hover/blur:border-accent/40 group-hover/blur:scale-105 transition-all">
                <Eye className="w-3.5 h-3.5 text-accent" /> {t('common.tapToShow')}
              </span>
            </div>
          )}
        </div>
      </div>
      {bottomAction && (
        <div className="mt-auto pt-2 -mb-1.5 -me-1.5 flex items-center justify-between gap-3 z-10">
          <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">{bottomMeta}</div>
          <div className="shrink-0">{bottomAction}</div>
        </div>
      )}
    </div>
  );
};

export default Card;
