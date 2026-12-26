import React, { useState } from 'react';
import { CalendarCheck2, CalendarSync } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../utils/api';
import { getFormattedDate } from '../../utils/dateHelpers';
import { askForCalendar } from '../../utils/googleAccess';
import { listCalendars, readCalendars, saveImport } from '../../utils/googleCalendar';
import { formatNumber } from '../../utils/hijri';
import { Button } from '../Button';
import { FormError } from '../FormKit';
import { Modal } from '../Modal';

const FAILURES = ['offline', 'busy', 'expired', 'notEnabled', 'denied', 'popup'];
const post = async (url, body) => (await api.post(url, body)).data;

const Check = ({ checked, onChange, hex, children }) => (
  <label className="flex items-center gap-3 min-h-12 px-3.5 py-2 rounded-2xl bg-subtle cursor-pointer">
    {hex && <span className="w-3 h-3 rounded-full shrink-0" style={{ background: hex }} aria-hidden="true" />}
    <span className="flex-1 min-w-0 text-[15px] font-semibold text-primary break-words">{children}</span>
    <input type="checkbox" className="w-6 h-6 shrink-0 accent-[var(--color-accent)] cursor-pointer" checked={checked} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

// Brings the events of the user's Google calendars into Life OS.
export const ImportDialog = ({ onClose, onImported }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [step, setStep] = useState('start'); // start, choose, working, done
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [calendars, setCalendars] = useState([]);
  const [reminders, setReminders] = useState(true);
  const [progress, setProgress] = useState({ key: 'reading', n: 0 });
  const [result, setResult] = useState(null);

  const text = (key, n) => t(`calendar.google.${key}`).replace('{n}', formatNumber(n, language));
  const fail = (err, next) => {
    console.error('[Google Calendar import]:', err?.code, err?.message);
    setError(t(`calendar.google.errors.${FAILURES.includes(err?.code) ? err.code : err?.isAxiosError ? 'saving' : 'failed'}`));
    setStep(err?.code === 'expired' ? 'start' : next);
  };

  const connect = async () => {
    setError('');
    setBusy(true);
    try {
      const access = await askForCalendar(user?.email);
      if (!access) return;
      setCalendars(await listCalendars(access));
      setToken(access);
      setStep('choose');
    } catch (err) {
      fail(err, 'start');
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    const chosen = calendars.filter((c) => c.chosen);
    setError('');
    setProgress({ key: 'reading', n: 0 });
    setStep('working');
    try {
      const found = await readCalendars(token, chosen, {
        today: getFormattedDate(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        untitled: t('calendar.google.untitled'),
        reminders,
        onProgress: (n) => setProgress({ key: 'reading', n }),
      });
      setResult(await saveImport(post, found, chosen, (n) => setProgress({ key: 'saving', n })));
      setStep('done');
      onImported(reminders);
    } catch (err) {
      fail(err, 'choose');
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t(step === 'done' ? 'calendar.google.done' : 'calendar.google.title')}
      icon={step === 'done' ? CalendarCheck2 : CalendarSync}
      tone={step === 'done' ? 'teal' : 'indigo'}
      size="sm"
    >
      <div data-untracked className="flex flex-col gap-5">
        {step === 'start' && (
          <>
            <p className="text-[15px] text-secondary">{t('calendar.google.intro')}</p>
            <FormError>{error}</FormError>
            <Button size="lg" loading={busy} onClick={connect}>{t('calendar.google.connect')}</Button>
          </>
        )}

        {step === 'choose' && (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold text-secondary mb-2">{t('calendar.google.choose')}</legend>
              {calendars.map((c) => (
                <Check key={c.id} hex={c.hex} checked={c.chosen} onChange={(chosen) => setCalendars((list) => list.map((x) => (x.id === c.id ? { ...x, chosen } : x)))}>
                  {c.name}
                </Check>
              ))}
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <Check checked={reminders} onChange={setReminders}>{t('calendar.google.reminders')}</Check>
              <p className="text-[13px] text-muted px-1">{t('calendar.google.remindersHint')}</p>
            </div>
            <FormError>{error}</FormError>
            <Button size="lg" disabled={!calendars.some((c) => c.chosen)} onClick={run}>{t('calendar.google.import')}</Button>
          </>
        )}

        {step === 'working' && (
          <div className="flex flex-col gap-4 py-2" role="status">
            <div className="h-2 rounded-full bg-subtle overflow-hidden" aria-hidden="true">
              <div className="h-full w-full rounded-full bg-accent animate-pulse" />
            </div>
            <p className="text-[15px] text-primary font-semibold">{text(progress.key, progress.n)}</p>
            <p className="text-sm text-muted">{t('calendar.google.keepOpen')}</p>
          </div>
        )}

        {step === 'done' && (
          <>
            <ul className="flex flex-col gap-1.5 text-[15px] text-primary" role="status">
              {['added', 'updated', 'kept', 'removed', 'skipped']
                .filter((key) => result[key] > 0 || key === 'added')
                .map((key) => <li key={key}>{text(key, result[key])}</li>)}
            </ul>
            <p className="text-sm text-muted">{t('calendar.google.again')}</p>
            <Button size="lg" onClick={onClose}>{t('common.close')}</Button>
          </>
        )}
      </div>
    </Modal>
  );
};

export default ImportDialog;
