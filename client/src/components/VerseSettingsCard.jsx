import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatNumber } from '../utils/hijri';
import { deviceNotifications } from '../utils/notifications';
import { isNativeApp } from '../utils/platform';
import { COUNTS, SOURCES, VERSES_CHANGED, loadVerseSettings, saveVerseSettings } from '../utils/verses';
import { Button } from './Button';
import { Card } from './Card';
import { PickerInput } from './LocalInputs';

// How often, when and from where this device sends a verse or hadith. Only when
// `canNotify`.
export const VerseSettingsCard = () => {
  const { t, language } = useLanguage();
  const [settings, setSettings] = useState(() => loadVerseSettings(localStorage));
  const [allowed, setAllowed] = useState(true);

  // Check again on return, in case it was changed in the phone's settings.
  const check = useCallback(async () => {
    try {
      setAllowed((await deviceNotifications.checkPermissions()).display === 'granted');
    } catch (err) {
      console.error('[Verse notifications]:', err?.code, err?.message);
    }
  }, []);
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && check();
    check();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [check]);

  const change = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveVerseSettings(localStorage, next);
    window.dispatchEvent(new Event(VERSES_CHANGED));
  };
  const allow = async () => {
    await deviceNotifications.requestPermissions().catch(() => {});
    await check();
    change({ on: true });
  };
  // At least one source stays chosen.
  const toggleSource = (id) => {
    const sources = SOURCES.filter((s) => (s === id ? !settings.sources.includes(s) : settings.sources.includes(s)));
    if (sources.length) change({ sources });
  };

  return (
    <Card title={t('verses.title')} subtitle={t('verses.subtitle')} icon={BookOpen}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 min-h-14 px-4 py-2 rounded-2xl bg-subtle">
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-primary">{t('verses.notify')}</span>
            <span className="block text-[13px] text-muted">{t(isNativeApp ? 'prayer.notifyHint' : 'prayer.notifyHintWeb')}</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.on}
            aria-label={t('verses.notify')}
            onClick={() => (settings.on ? change({ on: false }) : allow())}
            className="shrink-0 h-11 flex items-center cursor-pointer"
          >
            <span className={`w-12 h-7 p-1 rounded-full flex transition-colors ${settings.on ? 'bg-accent justify-end' : 'bg-[var(--color-text-muted)] justify-start'}`}>
              <span className="w-5 h-5 rounded-full bg-surface" />
            </span>
          </button>
        </div>

        {settings.on && !allowed && (
          <div role="alert" className="p-4 rounded-[22px] bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] space-y-3">
            <p className="text-sm font-semibold">{t(isNativeApp ? 'reminders.blocked' : 'reminders.blockedWeb')}</p>
            <Button type="button" variant="secondary" size="sm" onClick={allow}>{t('reminders.allow')}</Button>
          </div>
        )}

        {settings.on && (
          <>
            <label className="flex flex-col gap-1.5 min-w-0">
              <span className="text-sm font-semibold text-secondary">{t('verses.count')}</span>
              <select className="input-base" value={settings.count} onChange={(e) => change({ count: Number(e.target.value) })}>
                {COUNTS.map((n) => <option key={n} value={n}>{t('verses.times').replace('{n}', formatNumber(n, language))}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              {['from', 'to'].map((edge) => (
                <label key={edge} className="flex flex-col gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-secondary">{t(`verses.${edge}`)}</span>
                  <PickerInput
                    type="time"
                    // iOS gives time fields a width of their own.
                    className="input-base w-full min-w-0 max-w-full box-border appearance-none"
                    value={settings[edge]}
                    onChange={(e) => e.target.value && change({ [edge]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-secondary">{t('verses.which')}</span>
              <div role="group" aria-label={t('verses.which')} className="flex flex-wrap gap-2">
                {SOURCES.map((id) => {
                  const on = settings.sources.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleSource(id)}
                      className={`h-11 px-4 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${on ? 'bg-accent text-[var(--color-on-accent)]' : 'bg-subtle text-secondary'}`}
                    >
                      {t(`verses.sources.${id}`)}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </Card>
  );
};

export default VerseSettingsCard;
