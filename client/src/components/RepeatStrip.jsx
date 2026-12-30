import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Choices } from './FormKit';

// Recent entries: tapping one fills in the form. `entries` is [{ id, label, entry }].
export const RepeatStrip = ({ entries, onPick }) => {
  const { t } = useLanguage();
  if (!entries.length) return null;
  return (
    <Choices
      label={t('form.repeat')}
      as="strip"
      untracked
      value={null}
      onChange={(id) => onPick(entries.find((e) => e.id === id).entry)}
      options={entries.map(({ id, label }) => ({ value: id, label }))}
    />
  );
};

export default RepeatStrip;
