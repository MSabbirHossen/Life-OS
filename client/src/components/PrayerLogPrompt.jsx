import React, { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notifyError, notifyGuestAction, showSuccessToast } from '../utils/alerts';
import api from '../utils/api';
import { formatLongDate } from '../utils/hijri';
import { notePrayer, prayerToRecord } from '../utils/prayerLog';
import { prayerName } from '../utils/prayerTimes';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Button } from './Button';
import { Modal } from './Modal';

const ANSWERS = ['onTime', 'jamaah', 'late', 'missed'];

// Asks how a prayer went, when a notification opened the page (?record=asr&date=…).
// `onSaved(date, prayer, status)` gets the prayer as the log names it: 'Asr'.
export const PrayerLogPrompt = ({ onSaved }) => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [saving, setSaving] = useState(false);
  const asked = prayerToRecord(params);

  const close = useCallback(() => setParams({}, { replace: true }), [setParams]);
  if (!asked) return null;

  const { id, date } = asked;
  const prayer = id[0].toUpperCase() + id.slice(1);
  const name = prayerName(id, t);

  const answer = async (status) => {
    setSaving(true);
    try {
      if (user) {
        await api.post('/islamic/salah', { date, prayerName: prayer, salah: prayer, status });
        showSuccessToast(`${name}: ${t(`today.status.${status}`)}`);
      } else {
        notifyGuestAction(`${prayer} prayer`, `marked as ${status}`);
      }
      notePrayer(date, prayer, status);
      notifyStreakUpdate();
      onSaved(date, prayer, status);
      close();
    } catch (err) {
      console.error('Failed to record the prayer', err);
      notifyError(err, t('prayer.askFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={close} title={t('prayer.askTitle').replace('{prayer}', name)} subtitle={formatLongDate(date, language)} maxWidth="max-w-md">
      <div className="grid grid-cols-2 gap-3">
        {ANSWERS.map((status) => (
          <button
            key={status}
            type="button"
            disabled={saving}
            onClick={() => answer(status)}
            className={`min-h-14 px-4 rounded-2xl text-base font-bold cursor-pointer transition-opacity disabled:opacity-50 ${status === 'missed' ? 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]' : 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]'}`}
          >
            {t(`today.status.${status}`)}
          </button>
        ))}
      </div>
      <Button type="button" variant="ghost" className="w-full mt-3" onClick={close}>{t('prayer.askNotYet')}</Button>
    </Modal>
  );
};

export default PrayerLogPrompt;
