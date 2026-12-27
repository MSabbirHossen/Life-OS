import React, { useState } from 'react';
import { Card } from './Card';
import { TrendingUp, TrendingDown, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  color = 'cerulean',
  className = '',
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

  const colorMap = {
    cerulean: 'bg-[#4B3FD1]/10 text-[#4B3FD1] dark:text-[#A79EF8] border-[#4B3FD1]/20',
    sky: 'bg-[#7B6FF0]/10 text-[#4B3FD1] dark:text-[#57CFFF] border-[#7B6FF0]/20',
    blue: 'bg-[#2B2380]/10 text-[#2B2380] dark:text-[#56B8FF] border-[#2B2380]/20',
    indigo: 'bg-[#4B3FD1]/10 text-[#4B3FD1] dark:text-[#A79EF8] border-[#4B3FD1]/20',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    purple: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    cyan: 'bg-[#7B6FF0]/10 text-[#4B3FD1] dark:text-[#57CFFF] border-[#7B6FF0]/20',
  };

  const selectedColor = colorMap[color] || colorMap.cerulean;

  return (
    <Card
      hover
      onClick={isBlurred ? (e) => handleToggleBlur(e) : onClick}
      className={`p-4 sm:p-5 rounded-[24px] relative ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted block truncate">
              {title}
            </span>
            {allowBlur && (
              <button
                type="button"
                onClick={handleToggleBlur}
                className={`p-1 rounded-lg border transition-all duration-200 cursor-pointer shrink-0 ${
                  isBlurred
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25 shadow-xs'
                    : 'text-secondary hover:text-primary hover:bg-subtle border-transparent hover:border-theme'
                }`}
                title={isBlurred ? t('today.unblur') : t('today.blur')}
                aria-label={isBlurred ? t('today.unblur') : t('today.blur')}
              >
                {isBlurred ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
            )}
          </div>

          <div className="relative mt-0.5">
            <div
              className={`transition-all duration-200 ${
                isBlurred ? 'filter blur-md select-none opacity-30 pointer-events-none' : ''
              }`}
            >
              <div className="font-heading text-2xl sm:text-[1.75rem] leading-tight font-extrabold text-primary tracking-tight truncate">
                {value}
              </div>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                {subtitle && (
                  <span className="text-[13px] text-muted truncate max-w-full">
                    {subtitle}
                  </span>
                )}
                {trend && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold border ${
                      trend.positive
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                    }`}
                  >
                    {trend.positive ? (
                      <TrendingUp className="w-2.5 h-2.5" />
                    ) : (
                      <TrendingDown className="w-2.5 h-2.5" />
                    )}
                    {trend.value}
                  </span>
                )}
              </div>
            </div>

            {isBlurred && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleBlur(e);
                }}
                className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer rounded-lg hover:bg-surface/20 transition-all"
                title={t('common.tapToShow')}
              >
                <span className="px-2 py-0.5 rounded-md bg-surface/90 border border-theme text-xs font-bold text-secondary shadow-xs flex items-center gap-1">
                  <Eye className="w-3 h-3 text-accent" /> {t('today.show')}
                </span>
              </div>
            )}
          </div>
        </div>

        {Icon && (
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center border-0 shrink-0 ${selectedColor}`}
          >
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        )}
      </div>
    </Card>
  );
};

export default StatCard;
