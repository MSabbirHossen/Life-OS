import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { Choices, NumberField, Summary } from '../FormKit';
import { Modal, ModalFooter, ModalForm } from '../Modal';

const CheckInForm = ({ onSave }) => {
  const { t } = useLanguage();
  const units = useWeightUnit();
  const [weight, setWeight] = useState('');
  const [answers, setAnswers] = useState({ hunger: 'ok', energy: 'ok', follow: 'ok', medical: null });
  const ask = (key, label, options) => (
    <Choices
      label={t(label)} as="segment" value={answers[key]} onChange={(v) => setAnswers((now) => ({ ...now, [key]: v }))}
      options={options.map(([value, text]) => ({ value, label: t(text) }))}
    />
  );
  return (
    <ModalForm onSubmit={() => onSave({ weightKg: units.toKg(weight), ...answers })}>
      <NumberField label={t('planner.checkIn.weight')} optional unit={units.unit} hint={t('planner.checkIn.weightHint')} min={units.toShown(30)} max={units.toShown(300)} value={weight} onChange={setWeight} data-autofocus />
      {ask('hunger', 'diet.checkIn.hunger', [['low', 'diet.checkIn.hungerLow'], ['ok', 'diet.checkIn.hungerOk'], ['high', 'diet.checkIn.hungerHigh']])}
      {ask('energy', 'planner.checkIn.energy', [['low', 'planner.checkIn.energyLow'], ['ok', 'planner.checkIn.energyOk'], ['high', 'planner.checkIn.energyHigh']])}
      {ask('follow', 'diet.checkIn.follow', [['easy', 'diet.checkIn.followEasy'], ['ok', 'diet.checkIn.followOk'], ['hard', 'diet.checkIn.followHard']])}
      {ask('medical', 'diet.checkIn.medical', [[false, 'planner.form.no'], [true, 'planner.form.yes']])}
      {answers.medical && <Summary tone="coral" label={t('diet.stop.title')} note={t('diet.stop.ends')} />}
      <ModalFooter disabled={answers.medical === null} submitLabel={t(answers.medical ? 'planner.end' : 'planner.checkIn.button')} />
    </ModalForm>
  );
};

/** The questions at the end of a week. */
export const DietCheckIn = ({ isOpen, onClose, onSave }) => {
  const { t } = useLanguage();
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={CalendarCheck} tone="teal" title={t('planner.checkIn.title')}>
      <CheckInForm onSave={onSave} />
    </Modal>
  );
};
