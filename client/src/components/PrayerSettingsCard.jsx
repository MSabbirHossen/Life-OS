import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MoonStar } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { CITIES } from '../config/cities';
import { usePrayerSettings } from '../hooks/usePrayerSettings';
import { canNotify, deviceNotifications, platform } from '../utils/notifications';
import { isNativeApp } from '../utils/platform';
import { BEFORE, CLOCKS, METHODS, PRAYERS, cityFor, cityName, defaultAsr, defaultMethod, prayerName } from '../utils/prayerTimes';
import { Button } from './Button';
import { Card } from './Card';

const Field = ({ label, hint, children }) => (
  <label className="flex flex-col gap-1.5 min-w-0">
    <span className="text-sm font-semibold text-secondary">{label}</span>
    {children}
    {hint && <span className="text-[13px] text-muted">{hint}</span>}
  </label>
);

const SwitchRow = ({ label, hint, on, onToggle }) => (
  <div className="flex items-center gap-3 min-h-14 px-4 py-2 rounded-2xl bg-subtle">
    <span className="flex-1 min-w-0">
      <span className="block text-sm font-bold text-primary">{label}</span>
      <span className="block text-[13px] text-muted">{hint}</span>
    </span>
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onToggle} className="shrink-0 h-11 flex items-center cursor-pointer">
      <span className={`w-12 h-7 p-1 rounded-full flex transition-colors ${on ? 'bg-accent justify-end' : 'bg-[var(--color-text-muted)] justify-start'}`}>
        <span className="w-5 h-5 rounded-full bg-surface" />
      </span>
    </button>
  </div>
);

// City and calculation for the prayer times and their notifications.
export const PrayerSettingsCard = () => {
  const { t, language } = useLanguage();
  const { hash } = useLocation();
  const [settings, change] = usePrayerSettings();
  const [allowed, setAllowed] = useState(true);
  const [exact, setExact] = useState(true);
  const card = useRef(null);
  const city = cityFor(settings.city);

  // Links from the prayer times open here.
  useEffect(() => {
    if (hash !== '#prayer') return undefined;
    const id = window.setTimeout(() => card.current?.scrollIntoView({ block: 'start' }), 100);
    return () => window.clearTimeout(id);
  }, [hash]);

  // Check again on return, in case it was changed in the phone's settings.
  const check = useCallback(async () => {
    if (!canNotify) return;
    try {
      setAllowed((await deviceNotifications.checkPermissions()).display === 'granted');
      setExact((await deviceNotifications.checkExactNotificationSetting()).exact_alarm === 'granted');
    } catch (err) {
      console.error('[Prayer notifications]:', err?.code, err?.message);
    }
  }, []);
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && check();
    check();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [check]);

  const allow = async () => {
    await deviceNotifications.requestPermissions().catch(() => {});
    await check();
    // Saving the city too: until now it may only have been a suggestion.
    change({ notify: true, city: settings.city });
  };
  const allowCountdown = async () => {
    await deviceNotifications.requestPermissions().catch(() => {});
    await check();
    change({ countdown: true, city: settings.city });
  };
  const allowExact = async () => {
    await deviceNotifications.changeExactNotificationSetting().catch(() => {});
    check();
  };
  const toggleMuted = (id) =>
    change({ muted: settings.muted.includes(id) ? settings.muted.filter((p) => p !== id) : [...settings.muted, id] });

  return (
    <div ref={card} id="prayer" className="scroll-mt-24">
      <Card title={t('prayer.title')} subtitle={t('prayer.settingsSubtitle')} icon={MoonStar}>
        <div className="flex flex-col gap-4">
          <Field label={t('prayer.city')} hint={t('prayer.cityHint')}>
            <select className="input-base" value={settings.city} onChange={(e) => change({ city: e.target.value })}>
              {!city && <option value="">{t('prayer.cityPlaceholder')}</option>}
              {CITIES.map((c) => <option key={c.id} value={c.id}>{cityName(c, language)}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t('prayer.method')}>
              <select className="input-base" value={settings.method} onChange={(e) => change({ method: e.target.value })}>
                <option value="">{t('prayer.methodDefault').replace('{method}', t(`prayer.methods.${defaultMethod(city)}`))}</option>
                {METHODS.map((m) => <option key={m} value={m}>{t(`prayer.methods.${m}`)}</option>)}
              </select>
            </Field>
            <Field label={t('prayer.asr')}>
              <select className="input-base" value={settings.asr || defaultAsr(city)} onChange={(e) => change({ asr: e.target.value })}>
                {['standard', 'hanafi'].map((a) => <option key={a} value={a}>{t(`prayer.asrOptions.${a}`)}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t('prayer.clock')} hint={t('prayer.clockHint')}>
            <select className="input-base" value={settings.clock} onChange={(e) => change({ clock: e.target.value })}>
              {CLOCKS.map((id) => <option key={id} value={id}>{t(`prayer.clockOptions.${id}`)}</option>)}
            </select>
          </Field>

          {canNotify && city && (
            <div className="flex flex-col gap-3">
              {platform === 'android' && (
                <SwitchRow
                  label={t('prayer.countdown')}
                  hint={t('prayer.countdownHint')}
                  on={settings.countdown}
                  onToggle={() => (settings.countdown ? change({ countdown: false }) : allowCountdown())}
                />
              )}
              {platform === 'ios' && <p className="px-1 text-[13px] text-muted">{t('prayer.countdownIphone')}</p>}
              <SwitchRow
                label={t('prayer.notify')}
                hint={t(isNativeApp ? 'prayer.notifyHint' : 'prayer.notifyHintWeb')}
                on={settings.notify}
                onToggle={() => (settings.notify ? change({ notify: false }) : allow())}
              />

              {(settings.notify || (platform === 'android' && settings.countdown)) && !allowed && (
                <div role="alert" className="p-4 rounded-[22px] bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] space-y-3">
                  <p className="text-sm font-semibold">{t(isNativeApp ? 'reminders.blocked' : 'reminders.blockedWeb')}</p>
                  <Button type="button" variant="secondary" size="sm" onClick={settings.notify ? allow : allowCountdown}>{t('reminders.allow')}</Button>
                </div>
              )}
              {settings.notify && allowed && !exact && (
                <div role="alert" className="p-4 rounded-[22px] bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] space-y-3">
                  <p className="text-sm font-semibold">{t('prayer.inexact')}</p>
                  <Button type="button" variant="secondary" size="sm" onClick={allowExact}>{t('prayer.allowExact')}</Button>
                </div>
              )}

              {settings.notify && (
                <>
                  <Field label={t('prayer.when')}>
                    <select className="input-base" value={settings.before} onChange={(e) => change({ before: Number(e.target.value) })}>
                      {BEFORE.map((m) => <option key={m} value={m}>{t(`prayer.before.m${m}`)}</option>)}
                    </select>
                  </Field>
                  <div role="group" aria-label={t('prayer.which')} className="flex flex-wrap gap-2">
                    {PRAYERS.map((id) => {
                      const on = !settings.muted.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleMuted(id)}
                          className={`h-11 px-4 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${on ? 'bg-accent text-[var(--color-on-accent)]' : 'bg-subtle text-secondary'}`}
                        >
                          {prayerName(id, t)}
                        </button>
                      );
                    })}
                  </div>
                  <SwitchRow
                    label={t('prayer.ask')}
                    hint={t('prayer.askHint')}
                    on={settings.ask}
                    onToggle={() => change({ ask: !settings.ask })}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default PrayerSettingsCard;
