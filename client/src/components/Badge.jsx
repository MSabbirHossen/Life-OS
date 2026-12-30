import React from 'react';

// Colours of the theme: background and text, light and dark.
const NEUTRAL = 'bg-subtle text-secondary';
const INDIGO = 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]';
const TEAL = 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]';
const AMBER = 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]';
const CORAL = 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]';
const DANGER = 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]';

const VARIANTS = {
  neutral: NEUTRAL,
  primary: INDIGO,
  cerulean: INDIGO,
  indigo: INDIGO,
  info: INDIGO,
  sky: INDIGO,
  cyan: INDIGO,
  blue: INDIGO,
  purple: INDIGO,
  success: TEAL,
  emerald: TEAL,
  teal: TEAL,
  warning: AMBER,
  amber: AMBER,
  orange: CORAL,
  danger: DANGER,
  rose: DANGER,
};

export const Badge = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  className = '',
  icon: Icon,
}) => {
  const sizes = {
    xs: 'px-2 py-0.5 text-xs gap-1',
    sm: 'px-2.5 py-0.5 text-xs gap-1.5',
    md: 'px-3 py-1 text-[13px] gap-1.5',
  };

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full ${VARIANTS[variant] || NEUTRAL} ${sizes[size] || sizes.md} ${className}`}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 bg-current`} />
      )}
      {Icon && <Icon className="w-3 h-3 shrink-0" />}
      {children}
    </span>
  );
};

export default Badge;
