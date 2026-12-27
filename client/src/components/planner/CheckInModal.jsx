import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { camel } from '../../utils/plannerView';
import { Choices, NumberField } from '../FormKit';
import { Modal, ModalFooter, ModalForm } from '../Modal';

const PAIN = ['knees', 'lower back', 'shoulders', 'wrists'];

const CheckInForm = ({ onSave }) => {
  const { t } = useLanguage();
  const units = useWeightUnit();
  const [weight, setWeight] = useState('');
  const [energy, setEnergy] = useState('ok');
  const [soreness, setSoreness] = useState('ok');
  const [pain, setPain] = useState([]);
  return (
    <ModalForm onSubmit={() => onSave({ weightKg: units.toKg(weight), energy, soreness, pain })}>
      <NumberField label={t('planner.checkIn.weight')} optional unit={units.unit} hint={t('planner.checkIn.weightHint')} min={units.toShown(30)} max={units.toShown(300)} value={weight} onChange={setWeight} data-autofocus />
      <Choices
        label={t('planner.checkIn.energy')} as="segment" value={energy} onChange={setEnergy}
        options={[['low', 'energyLow'], ['ok', 'energyOk'], ['high', 'energyHigh']].map(([value, key]) => ({ value, label: t(`planner.checkIn.${key}`) }))}
      />
      <Choices
        label={t('planner.checkIn.soreness')} as="segment" value={soreness} onChange={setSoreness}
        options={[['low', 'soreLow'], ['ok', 'soreOk'], ['high', 'soreHigh']].map(([value, key]) => ({ value, label: t(`planner.checkIn.${key}`) }))}
      />
      <Choices
        label={t('planner.checkIn.pain')} optional value={pain}
        onChange={(p) => setPain(pain.includes(p) ? pain.filter((x) => x !== p) : [...pain, p])}
        options={PAIN.map((p) => ({ value: p, label: t(`planner.areas.${camel(p)}`) }))}
      />
      <ModalFooter submitLabel={t('planner.checkIn.button')} />
    </ModalForm>
  );
};

/** The questions at the end of a week. */
export const CheckInModal = ({ isOpen, onClose, onSave }) => {
  const { t } = useLanguage();
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={CalendarCheck} tone="coral" title={t('planner.checkIn.title')}>
      <CheckInForm onSave={onSave} />
    </Modal>
  );
};
