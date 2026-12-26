import React, { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Clock, Moon, Users, X } from 'lucide-react';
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

const ANSWERS = [
  { status: 'onTime', icon: Check, tone: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]' },
  { status: 'jamaah', icon: Users, tone: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]' },
  { status: 'late', icon: Clock, tone: 'bg-subtle text-primary' },
  { status: 'missed', icon: X, tone: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]' },
];

// Asks how a prayer went, when a notification opened the page (?record=asr&date=…).
// `onSaved(date, prayer, status)` gets the prayer as the log names it: 'Asr'.
export const PrayerLogPrompt = ({ onSaved }) => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [saving, setSaving] = useState('');
  const open = prayerToRecord(params);
  // Kept while the sheet moves away, after the address has been cleared.
  const [asked, setAsked] = useState(open);
  if (open && (open.id !== asked?.id || open.date !== asked?.date)) setAsked(open);

  const close = useCallback(() => setParams({}, { replace: true }), [setParams]);
  if (!asked) return null;

  const { id, date } = asked;
  const prayer = id[0].toUpperCase() + id.slice(1);
  const name = prayerName(id, t);

  const answer = async (status) => {
    setSaving(status);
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
      setSaving('');
    }
  };

  return (
    <Modal
      isOpen={Boolean(open)}
      onClose={close}
      title={t('prayer.askTitle').replace('{prayer}', name)}
      subtitle={formatLongDate(date, language)}
      icon={Moon}
      tone="teal"
      size="sm"
    >
      <div className="grid grid-cols-2 gap-3">
        {ANSWERS.map(({ status, icon: Icon, tone }) => (
          <button
            key={status}
            type="button"
            disabled={Boolean(saving)}
            onClick={() => answer(status)}
            className={`min-h-24 p-4 rounded-[20px] flex flex-col items-start justify-between gap-3 text-start text-base font-bold cursor-pointer transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${saving && saving !== status ? 'opacity-40' : ''} ${tone}`}
          >
            <Icon className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
            {t(`today.status.${status}`)}
          </button>
        ))}
      </div>
      <Button variant="ghost" size="lg" className="w-full mt-3" disabled={Boolean(saving)} onClick={close}>{t('prayer.askNotYet')}</Button>
    </Modal>
  );
};

export default PrayerLogPrompt;
