import React, { cloneElement, isValidElement, useId, useState } from 'react';
import { Check, ChevronDown, Minus, Plus, Search, TriangleAlert, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from './Logo';

// The building blocks of every form in a modal.

const labelText = 'text-sm font-semibold text-secondary';

// The small text button next to a label: "Now", "Today", "Add".
export const LabelAction = ({ children, ...rest }) => (
  <button type="button" className="label-action" {...rest}>
    {children}
  </button>
);

const LabelRow = ({ id, htmlFor, label, optional, action }) => {
  const { t } = useLanguage();
  const Tag = htmlFor ? 'label' : 'span';
  return (
    <div className="flex items-center justify-between gap-2 min-h-5 mb-1.5">
      <Tag id={id} htmlFor={htmlFor} className={`${labelText} min-w-0`}>
        {label}
        {optional && <span className="font-normal text-muted"> ({t('form.optional', 'optional')})</span>}
      </Tag>
      {action}
    </div>
  );
};

// A label, its input and an optional hint. Fields are required unless marked.
export const Field = ({ label, optional, action, hint, className = '', children }) => {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={`min-w-0 ${className}`}>
      <LabelRow htmlFor={id} label={label} optional={optional} action={action} />
      {isValidElement(children) ? cloneElement(children, { id, 'aria-describedby': hintId }) : children}
      {hint && <p id={hintId} className="mt-1.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
};

// A number with its unit, and − / + when `stepBy` is given.
export const NumberField = ({ label, unit, value, onChange, stepBy, min = 0, max, optional, action, hint, className, inputClassName = '', ...rest }) => {
  const { t } = useLanguage();
  const move = (by) => {
    const next = Math.round(((Number(value) || 0) + by) * 1000) / 1000;
    onChange(String(Math.min(max ?? Infinity, Math.max(min, next))));
  };
  const step = (by, Icon, key, fallback) => (
    <button
      type="button"
      onClick={() => move(by)}
      disabled={by < 0 ? (Number(value) || 0) <= min : max !== undefined && Number(value) >= max}
      aria-label={t(key, fallback).replace('{x}', label)}
      className="number-step"
    >
      <Icon className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );

  return (
    <Field label={label} optional={optional} action={action} hint={hint} className={className}>
      <NumberInput
        unit={unit}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        inputClassName={`${stepBy ? 'text-center' : ''} ${inputClassName}`}
        before={stepBy && step(-stepBy, Minus, 'form.decrease', 'Less: {x}')}
        after={stepBy && step(stepBy, Plus, 'form.increase', 'More: {x}')}
        {...rest}
      />
    </Field>
  );
};

const NumberInput = ({ unit, value, onChange, inputClassName, before, after, ...rest }) => (
  <div className="number-field">
    {before}
    <input
      type="number"
      inputMode="decimal"
      step="any"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      // Scrolling the form must not change the number.
      onWheel={(e) => e.currentTarget.blur()}
      className={inputClassName}
      {...rest}
    />
    {unit && <span className="number-unit">{unit}</span>}
    {after}
  </div>
);

const CHOICE_LAYOUTS = {
  // A few answers side by side
  segment: { group: 'choice-segment', item: 'choice-segment-item' },
  // Any number of short answers
  chips: { group: 'flex flex-wrap gap-2', item: 'choice-chip' },
  // One line of shortcuts that scrolls sideways
  strip: { group: 'choice-strip no-scrollbar', item: 'choice-chip choice-chip-sm' },
  // Answers that need an icon or a line of explanation
  cards: { group: 'grid gap-2', item: 'choice-card' },
};

// Pick one answer, or several when `value` is an array. `onChange` gets the
// answer that was pressed.
export const Choices = ({ label, options, value, onChange, as = 'chips', columns = '', optional, action, hint, className = '', untracked }) => {
  const id = useId();
  const layout = CHOICE_LAYOUTS[as];
  const isOn = (v) => (Array.isArray(value) ? value.includes(v) : value === v);

  return (
    <div className={`min-w-0 ${className}`} data-untracked={untracked}>
      {label && <LabelRow id={id} label={label} optional={optional} action={action} />}
      <div role="group" aria-labelledby={label ? id : undefined} className={`${layout.group} ${columns}`}>
        {options.map((option) => {
          const { value: v, label: text, icon: Icon, emoji, desc, end, title } = typeof option === 'object' ? option : { value: option, label: option };
          const on = isOn(v);
          return (
            <button key={v} type="button" aria-pressed={on} title={title} aria-label={title} onClick={() => onChange(v)} className={layout.item}>
              {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
              {emoji && <span className="text-lg leading-none" aria-hidden="true">{emoji}</span>}
              {as === 'cards' ? (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-primary">{text}</span>
                    {desc && <span className="block text-[13px] text-muted">{desc}</span>}
                  </span>
                  {end}
                  <span className="choice-check" aria-hidden="true">{on && <Check className="w-3 h-3" strokeWidth={3.5} />}</span>
                </>
              ) : (
                text
              )}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-1.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
};

// Extra fields most entries don't need. Open from the start when they hold
// something. Never put a required field in here: closed, it can't be reached.
export const More = ({ label, open = false, children }) => {
  const { t } = useLanguage();
  const [startOpen] = useState(open);
  return (
    <details className="form-more" open={startOpen}>
      <summary>
        {label || t('form.more', 'More details')}
        <ChevronDown className="w-4 h-4" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-5 pt-4">{children}</div>
    </details>
  );
};

export const FormError = ({ children }) =>
  children ? (
    <p role="alert" className="flex items-start gap-2 p-3 rounded-2xl bg-[var(--color-danger-bg)] text-sm font-semibold text-[var(--color-danger)]">
      <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  ) : null;

// The answer a form works out while it is filled in.
const SUMMARY_TONES = {
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};
export const Summary = ({ tone = 'indigo', label, value, unit, note, children }) => (
  <div className={`p-4 rounded-[20px] ${SUMMARY_TONES[tone]}`} aria-live="polite">
    <div className="flex items-baseline justify-between gap-3 flex-wrap">
      <span className="text-sm font-semibold">{label}</span>
      <span className="font-heading text-2xl font-extrabold leading-none">
        {value}
        {unit && <span className="text-sm font-semibold font-sans"> {unit}</span>}
      </span>
    </div>
    {note && <p className="text-[13px] mt-1.5">{note}</p>}
    {children}
  </div>
);

// A text field that suggests entries while you type. Works with the arrow keys,
// Enter and Escape. `custom` is the last row: keep the text as it was typed.
export const SuggestField = ({
  label, value, onChange, suggestions, open, onOpenChange, onPick, renderItem = (item) => item,
  custom, onCustom, loading, optional, action, search, className, ...rest
}) => {
  const { t } = useLanguage();
  const [active, setActive] = useState(-1);
  const listId = useId();
  const rows = custom ? [...suggestions, null] : suggestions;
  const shown = open && suggestions.length > 0;

  const pick = (index) => {
    setActive(-1);
    onOpenChange(false);
    if (custom && index === suggestions.length) onCustom?.();
    else onPick(suggestions[index]);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!rows.length) return;
      e.preventDefault();
      onOpenChange(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = active === -1 && step === -1 ? rows.length - 1 : (active + step + rows.length) % rows.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (shown && e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      if (active >= 0) pick(active);
      else onOpenChange(false);
    } else if (shown && e.key === 'Escape') {
      e.preventDefault(); // closes the list, not the modal
      onOpenChange(false);
    }
  };

  return (
    <div className={`relative ${className || ''}`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onOpenChange(false)}>
      <Field label={label} optional={optional} action={action}>
        <SuggestInput
          search={search}
          loading={loading}
          clearLabel={t('form.clear', 'Clear')}
          value={value}
          onChange={(text) => {
            setActive(-1);
            onOpenChange(true);
            onChange(text);
          }}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={shown ? listId : undefined}
          aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          onFocus={() => suggestions.length > 0 && onOpenChange(true)}
          onKeyDown={onKeyDown}
          {...rest}
        />
      </Field>
      {shown && (
        <ul id={listId} role="listbox" aria-label={t('form.suggestions', 'Suggestions')} className="suggest-list">
          {rows.map((item, index) => (
            <li
              key={item?._id || item?.name || index}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps the focus in the field until the click has landed.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(index)}
            >
              {item === null ? custom : renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const SuggestInput = ({ search, loading, clearLabel, value, onChange, ...rest }) => (
  <div className="relative">
    {search && <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />}
    <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className={`input-base ${search ? 'suggest-search' : ''}`} {...rest} />
    {search && (loading || value) && (
      <span className="absolute end-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center">
        {loading ? (
          <Logo size="xs" loading />
        ) : (
          <button type="button" onClick={() => onChange('')} aria-label={clearLabel} className="icon-btn">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </span>
    )}
  </div>
);
