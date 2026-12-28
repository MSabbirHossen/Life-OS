import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

// Soft Bento building blocks shared by the redesigned pages.

const TILE_TONES = {
  plain: 'bg-surface card-shadow text-primary',
  ink: 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

const headerButton =
  'inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-[13px] font-semibold opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition no-underline text-inherit cursor-pointer';

// One bento tile. Optional header link (`link`) or button (`action`), and a
// privacy blur with its own eye button.
export const Tile = ({
  id,
  tone = 'plain',
  className = '',
  title,
  link,
  linkLabel,
  action,
  blurred,
  onToggleBlur,
  blurLabel,
  children,
}) => {
  const { isRTL } = useLanguage();
  const Arrow = isRTL ? ArrowLeft : ArrowRight;
  return (
    <section id={id} data-tile className={`scroll-mt-24 bento-tile relative rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 flex flex-col gap-4 min-w-0 ${TILE_TONES[tone]} ${className}`}>
      {(title || link || action || onToggleBlur) && (
        <div className="flex items-center justify-between gap-3 min-h-8">
          {title && <h2 className="text-lg font-bold leading-tight">{title}</h2>}
          <div className="flex items-center gap-1 ms-auto">
            {action && (
              <button type="button" onClick={action.onClick} className={headerButton}>
                {action.icon && <action.icon className="w-3.5 h-3.5" aria-hidden="true" />}
                {action.label}
              </button>
            )}
            {link && (
              <Link to={link} className={headerButton}>
                {linkLabel}
                <Arrow className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
            {onToggleBlur && (
              <button
                type="button"
                onClick={onToggleBlur}
                className="w-8 h-8 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                aria-label={blurLabel}
                aria-pressed={blurred}
                title={blurLabel}
              >
                {blurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      )}
      <div
        className={`flex flex-col gap-4 flex-1 transition-[filter] ${blurred ? 'blur-md select-none pointer-events-none' : ''}`}
        aria-hidden={blurred || undefined}
      >
        {children}
      </div>
    </section>
  );
};

export const Big = ({ children, className = '' }) => (
  <span className={`font-heading bento-big leading-none font-extrabold tracking-tight ${className}`}>{children}</span>
);

export const Meta = ({ children, className = '' }) => <span className={`text-sm opacity-80 ${className}`}>{children}</span>;

export const Label = ({ children }) => <span className="text-sm font-semibold opacity-75">{children}</span>;

// Rounded progress bar; `track` and `color` are CSS colours.
export const Bar = ({ value, color = 'var(--color-accent)', track = 'color-mix(in srgb, currentColor 16%, transparent)', height = 10, label }) => (
  <div
    className="w-full rounded-full overflow-hidden"
    style={{ height, background: track }}
    role={label ? 'progressbar' : undefined}
    aria-label={label}
    aria-valuenow={label ? Math.round(Math.max(0, Math.min(1, value)) * 100) : undefined}
    aria-valuemin={label ? 0 : undefined}
    aria-valuemax={label ? 100 : undefined}
  >
    <div
      className="h-full rounded-full transition-[width] duration-500"
      style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }}
    />
  </div>
);

// A large page title in the Soft Bento style, with an optional line under it
// and actions on the right.
export const BentoHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex flex-col gap-1.5 min-w-0">
      <h1 className="text-[2rem] sm:text-[2.75rem] leading-[1.05] font-extrabold tracking-tight text-primary text-wrap-balance">{title}</h1>
      {subtitle && <p className="text-base text-muted">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

// Seven small bars, one per day. `values` are 0..1; `labels` sit under them.
export const WeekBars = ({ values, labels, color = 'var(--color-accent)', highlightLast = true, height = 72, title }) => (
  <div className="flex items-end gap-1.5 sm:gap-2" style={{ height: height + 22 }} role="img" aria-label={title}>
    {values.map((v, i) => (
      <div key={i} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
        <div className="w-full rounded-[8px] overflow-hidden flex items-end" style={{ height, background: 'color-mix(in srgb, currentColor 10%, transparent)' }}>
          <div
            className="w-full rounded-[8px] transition-[height] duration-500"
            style={{
              height: `${Math.max(0, Math.min(1, v)) * 100}%`,
              background: color,
              opacity: highlightLast && i !== values.length - 1 ? 0.7 : 1,
            }}
          />
        </div>
        <span className="text-xs font-semibold opacity-70 truncate">{labels[i]}</span>
      </div>
    ))}
  </div>
);
