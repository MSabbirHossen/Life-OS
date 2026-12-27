import React, { useLayoutEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { formatDay, formatEventTime } from '../utils/eventTime';
import { comma, fromDigits } from '../utils/locale';

// Browsers write numbers, dates and times in the language of the device. These
// inputs show them in the language of the app; the values stay "12.5",
// "2026-12-27" and "14:30".

export const NumberBox = ({ value, onChange, min, max, step = 'any', ...rest }) => {
  const { language, t, digits } = useLanguage();
  const ref = useRef(null);
  const caret = useRef(null);
  const text = value ?? '';

  useLayoutEffect(() => {
    const el = ref.current;
    if (language === 'en' || !el) return;
    // Swapping the digits would otherwise send the caret to the end.
    if (caret.current !== null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
    const n = Number(text);
    const low = text !== '' && min !== undefined && n < Number(min);
    const high = text !== '' && max !== undefined && n > Number(max);
    el.setCustomValidity(
      low ? t('form.atLeast').replace('{n}', digits(min)) : high ? t('form.atMost').replace('{n}', digits(max)) : ''
    );
  }, [language, text, min, max, t, digits]);

  if (language === 'en') {
    return (
      <input
        ref={ref}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        // Scrolling the form must not change the number.
        onWheel={(e) => e.currentTarget.blur()}
        {...rest}
      />
    );
  }

  const whole = Number.isInteger(Number(step));
  return (
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={digits(text)}
      onChange={(e) => {
        const typed = fromDigits(e.target.value).replace(/[٫,]/g, '.');
        if (!(whole ? /^-?\d*$/ : /^-?\d*\.?\d*$/).test(typed) || (typed.startsWith('-') && Number(min ?? 0) >= 0)) return;
        caret.current = e.target.selectionStart;
        onChange(typed);
      }}
      {...rest}
      placeholder={rest.placeholder && digits(rest.placeholder)}
    />
  );
};

const written = {
  date: (value, language) => formatDay(value, language, { day: 'numeric', month: 'long', year: 'numeric' }),
  time: (value, language) => formatEventTime(value, language),
  'datetime-local': (value, language) => {
    const [date, time] = value.split('T');
    return `${formatDay(date, language, { day: 'numeric', month: 'short' })}${comma(language)}${formatEventTime(time, language)}`;
  },
};

/** `type` is date, time or datetime-local. `onChange` gets the event, as from an input. */
export const PickerInput = ({ type, value, className = 'input-base', ...rest }) => {
  const { language, t } = useLanguage();
  if (language === 'en') return <input type={type} value={value ?? ''} className={className} {...rest} />;

  const open = (e) => {
    try {
      e.currentTarget.showPicker?.();
    } catch {
      // Some browsers open it by themselves.
    }
  };
  return (
    <span className="picker-input">
      <input type={type} value={value ?? ''} className={className} onClick={open} {...rest} />
      <span className={`picker-text ${value ? '' : 'text-muted'}`} aria-hidden="true">
        {value ? written[type](value, language) : t(type === 'time' ? 'common.selectTime' : 'common.selectDate')}
      </span>
    </span>
  );
};
