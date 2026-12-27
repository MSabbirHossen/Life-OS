import React, { useId } from 'react';
import { Calendar } from 'lucide-react';
import { getFormattedDate } from '../utils/dateHelpers';
import { useLanguage } from '../context/LanguageContext';
import { LabelAction } from './FormKit';
import { PickerInput } from './LocalInputs';

// A date field. `quickToday` offers a way back to today when another day is chosen.
export const DateInput = ({
  label,
  value,
  onChange,
  required = false,
  optional = false,
  className = '',
  disabled = false,
  min,
  max,
  quickToday = true,
}) => {
  const { t } = useLanguage();
  const id = useId();
  const today = getFormattedDate();

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-2 min-h-5 mb-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-secondary min-w-0">
          {label || t('common.date')}
          {optional && <span className="font-normal text-muted"> ({t('form.optional', 'optional')})</span>}
        </label>
        {quickToday && value !== today && !disabled && (
          <LabelAction onClick={() => onChange(today)}>{t('common.today')}</LabelAction>
        )}
      </div>
      <div className="relative">
        <PickerInput
          id={id}
          type="date"
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className="input-base date-input"
        />
        <Calendar className="absolute end-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
      </div>
    </div>
  );
};

export default DateInput;
