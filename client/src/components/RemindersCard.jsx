import React, { useCallback, useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';
import { useLanguage } from '../context/LanguageContext';
import { deviceNotifications } from '../utils/notifications';
import { isNativeApp } from '../utils/platform';
import { REMINDERS, REMINDERS_CHANGED, loadReminders, saveReminders, syncReminders } from '../utils/reminders';
import { PickerInput } from './LocalInputs';

// Choose which reminders this device sends, and when. Only when `canNotify`.
export const RemindersCard = () => {
  const { t } = useLanguage();
  const [settings, setSettings] = useState(() => loadReminders(localStorage));
  const [allowed, setAllowed] = useState(true);
  const [failed, setFailed] = useState(false);

  const sync = useCallback(async () => {
    try {
      setAllowed(await syncReminders(deviceNotifications, localStorage, t));
      setFailed(false);
    } catch (err) {
      console.error('[Reminders]:', err?.code, err?.message);
      setFailed(true);
    }
  }, [t]);

  // Check again on return, in case notifications were changed in the phone's settings.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && sync();
    sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [sync]);

  const change = (id, patch) => {
    const next = { ...settings, [id]: { ...settings[id], ...patch } };
    setSettings(next);
    saveReminders(localStorage, next);
    window.dispatchEvent(new Event(REMINDERS_CHANGED)); // The widget lists them.
    sync();
  };

  const allow = async () => {
    await deviceNotifications.requestPermissions().catch(() => {});
    sync();
  };

  return (
    <Card title={t('reminders.title')} subtitle={t('reminders.subtitle')} icon={Bell}>
      {!allowed && (
        <div role="alert" className="mb-3 p-4 rounded-[22px] bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] space-y-3">
          <p className="text-sm font-semibold">{t(isNativeApp ? 'reminders.blocked' : 'reminders.blockedWeb')}</p>
          <Button type="button" variant="secondary" size="sm" onClick={allow}>{t('reminders.allow')}</Button>
        </div>
      )}
      {failed && (
        <p role="alert" className="mb-3 text-sm font-semibold text-[var(--tone-coral-fg)]">{t('reminders.failed')}</p>
      )}
      {!isNativeApp && <p className="mb-3 text-[13px] text-muted">{t('reminders.webHint')}</p>}
      <ul className="space-y-2">
        {REMINDERS.map((r) => {
          const { on, time } = settings[r.id];
          const label = t(r.labelKey);
          return (
            <li key={r.id} className="flex items-center gap-3 min-h-14 px-4 py-2 rounded-2xl bg-subtle">
              <span className="flex-1 min-w-0 text-sm font-bold text-primary">{label}</span>
              {on && (
                <PickerInput
                  type="time"
                  value={time}
                  onChange={(e) => e.target.value && change(r.id, { time: e.target.value })}
                  aria-label={`${label}: ${t('reminders.time')}`}
                  className="h-10 px-2 rounded-xl bg-surface text-sm font-bold text-primary"
                />
              )}
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={label}
                onClick={() => change(r.id, { on: !on })}
                className="shrink-0 h-11 flex items-center cursor-pointer"
              >
                <span className={`w-12 h-7 p-1 rounded-full flex transition-colors ${on ? 'bg-accent justify-end' : 'bg-[var(--color-text-muted)] justify-start'}`}>
                  <span className="w-5 h-5 rounded-full bg-surface" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
};

export default RemindersCard;
