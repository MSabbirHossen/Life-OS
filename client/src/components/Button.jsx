import React from 'react';
import { Logo } from './Logo';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  type = 'button',
  form,
  disabled = false,
  loading = false,
  className = '',
  icon: Icon,
  iconPosition = 'left',
}) => {
  const baseStyles =
    'relative inline-flex items-center justify-center font-semibold rounded-full transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-accent)] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98]';

  const variants = {
    primary: 'bg-accent text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]',
    gradient: 'bg-accent text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]',
    secondary: 'bg-surface text-primary card-shadow hover:bg-[var(--color-surface-hover)]',
    outline: 'bg-transparent text-primary border border-theme hover:border-accent hover:text-accent',
    ghost: 'bg-transparent text-secondary hover:text-primary hover:bg-subtle',
    danger: 'bg-[var(--color-danger)] text-white hover:opacity-90',
    success: 'bg-[var(--color-success)] text-white hover:opacity-90',
  };

  const sizes = {
    xs: 'h-8 px-3 text-xs gap-1.5',
    sm: 'h-9 px-3.5 text-[13px] gap-1.5',
    md: 'h-11 px-4 text-sm gap-2',
    lg: 'h-12 px-5 text-base gap-2.5',
  };

  return (
    <button
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
    >
      {loading ? (
        <Logo size={size === 'xs' ? 'xs' : 'sm'} loading={true} />
      ) : (
        Icon && iconPosition === 'left' && <Icon className="w-4 h-4 shrink-0" />
      )}
      {children}
      {!loading && Icon && iconPosition === 'right' && <Icon className="w-4 h-4 shrink-0" />}
    </button>
  );
};

export default Button;
