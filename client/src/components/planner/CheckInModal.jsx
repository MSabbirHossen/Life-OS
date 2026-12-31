import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { camel } from '../../utils/plannerView';
import { Choices, NumberField, Summary } from '../FormKit';
import { Modal, ModalFooter, ModalForm } from '../Modal';

const PAIN = ['knees', 'lower back', 'shoulders', 'wrists'];

const CheckInForm = ({ workouts, meals, onSave }) => {
  const { t } = useLanguage();
  const units = useWeightUnit();
  const [weight, setWeight] = useState('');
  const [answers, setAnswers] = useState({ energy: 'ok', soreness: 'ok', pain: [], hunger: 'ok', follow: 'ok', medical: null });
  const set = (key) => (value) => setAnswers((now) => ({ ...now, [key]: value }));
  const ask = (key, label, options) => (
    <Choices label={t(label)} as="segment" value={answers[key]} onChange={set(key)} options={options.map(([value, text]) => ({ value, label: t(text) }))} />
  );
  return (
    <ModalForm onSubmit={() => onSave({ weightKg: units.toKg(weight), ...answers })}>
      <NumberField label={t('planner.checkIn.weight')} optional unit={units.unit} hint={t('planner.checkIn.weightHint')} min={units.toShown(30)} max={units.toShown(300)} value={weight} onChange={setWeight} data-autofocus />
      {ask('energy', 'planner.checkIn.energy', [['low', 'planner.checkIn.energyLow'], ['ok', 'planner.checkIn.energyOk'], ['high', 'planner.checkIn.energyHigh']])}
      {workouts && (
        <>
          {ask('soreness', 'planner.checkIn.soreness', [['low', 'planner.checkIn.soreLow'], ['ok', 'planner.checkIn.soreOk'], ['high', 'planner.checkIn.soreHigh']])}
          <Choices
            label={t('planner.checkIn.pain')} optional value={answers.pain}
            onChange={(p) => set('pain')(answers.pain.includes(p) ? answers.pain.filter((x) => x !== p) : [...answers.pain, p])}
            options={PAIN.map((p) => ({ value: p, label: t(`planner.areas.${camel(p)}`) }))}
          />
        </>
      )}
      {meals && (
        <>
          {ask('hunger', 'diet.checkIn.hunger', [['low', 'diet.checkIn.hungerLow'], ['ok', 'diet.checkIn.hungerOk'], ['high', 'diet.checkIn.hungerHigh']])}
          {ask('follow', 'diet.checkIn.follow', [['easy', 'diet.checkIn.followEasy'], ['ok', 'diet.checkIn.followOk'], ['hard', 'diet.checkIn.followHard']])}
          {ask('medical', 'diet.checkIn.medical', [[false, 'planner.form.no'], [true, 'planner.form.yes']])}
          {answers.medical && <Summary tone="coral" label={t('diet.stop.title')} note={`${t('diet.stop.ends')} ${t('planner.form.healthNote')}`} />}
        </>
      )}
      <ModalFooter disabled={meals && answers.medical === null} submitLabel={t('planner.checkIn.button')} />
    </ModalForm>
  );
};

/** The questions at the end of a week, for the workouts and the meals at once. */
export const CheckInModal = ({ isOpen, onClose, workouts, meals, onSave }) => {
  const { t } = useLanguage();
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={CalendarCheck} tone="coral" title={t('planner.checkIn.title')}>
      <CheckInForm workouts={workouts} meals={meals} onSave={onSave} />
    </Modal>
  );
};
