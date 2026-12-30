import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, ChevronLeft, ChevronRight, Code2, Download, MoonStar, SlidersHorizontal, Target, User } from 'lucide-react';
import { AccountCard } from '../components/AccountCard';
import { Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Button } from '../components/Button';
import { Choices, Field, NumberField } from '../components/FormKit';
import { PrayerSettingsCard } from '../components/PrayerSettingsCard';
import { RemindersCard } from '../components/RemindersCard';
import { VerseSettingsCard } from '../components/VerseSettingsCard';
import { DOWNLOAD_PATH } from '../config/appDownload';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { usePrayerSettings } from '../hooks/usePrayerSettings';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyError, notifyGuestAction, showLoginRequired, showSuccessToast } from '../utils/alerts';
import api from '../utils/api';
import { formatDuration, formatMoney } from '../utils/hijri';
import { currencyLabel, currencyName } from '../utils/locale';
import { canNotify } from '../utils/notifications';
import { between } from '../utils/plannerView';
import { isNativeApp } from '../utils/platform';
import { cityFor, cityName } from '../utils/prayerTimes';

const CURRENCY_OPTIONS = [
  { code: 'USD', flag: '🇺🇸' },
  { code: 'BDT', flag: '🇧🇩' },
  { code: 'SAR', flag: '🇸🇦' },
  { code: 'EUR', flag: '🇪🇺' },
  { code: 'GBP', flag: '🇬🇧' },
  { code: 'AED', flag: '🇦🇪' },
  { code: 'INR', flag: '🇮🇳' },
  { code: 'CAD', flag: '🇨🇦' },
  { code: 'AUD', flag: '🇦🇺' },
  { code: 'QAR', flag: '🇶🇦' },
  { code: 'MYR', flag: '🇲🇾' },
  { code: 'TRY', flag: '🇹🇷' },
  { code: 'JPY', flag: '🇯🇵' },
  { code: 'KWD', flag: '🇰🇼' },
  { code: 'OMR', flag: '🇴🇲' },
  { code: 'PKR', flag: '🇵🇰' },
];

// What the goals can be; anything else isn't saved.
const GOALS = { calories: [500, 10000], study: [1, 1440], weight: [20, 400] };
const inRange = (value, [low, high]) => value !== '' && Number(value) >= low && Number(value) <= high;

// The parts of the settings, in the order of the list.
const SECTIONS = [
  { id: 'general', icon: SlidersHorizontal },
  { id: 'goals', icon: Target },
  { id: 'prayer', icon: MoonStar },
  ...(canNotify ? [{ id: 'notifications', icon: Bell }] : []),
  { id: 'account', icon: User },
];

const ROW = 'flex items-center gap-3 min-h-16 px-4 py-2.5 no-underline text-primary transition-colors';
const GROUP = 'm-0 p-0 list-none bg-surface rounded-xl card-shadow overflow-hidden divide-y divide-[var(--color-border-subtle)]';

const Row = ({ to, icon: Icon, title, hint, current }) => {
  const { isRTL } = useLanguage();
  const Chevron = isRTL ? ChevronLeft : ChevronRight;
  return (
    <li>
      <Link to={to} aria-current={current ? 'true' : undefined} className={`${ROW} ${current ? 'lg:bg-[var(--color-accent-light)]' : ''} hover:bg-subtle`}>
        <span className="w-10 h-10 rounded-2xl bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
          <Icon className="w-[18px] h-[18px]" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-bold">{title}</span>
          {hint && <span className="block text-[13px] text-muted truncate">{hint}</span>}
        </span>
        <Chevron className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
      </Link>
    </li>
  );
};

export const Settings = () => {
  const { t, language, setLanguage, supportedLanguages, currentLangObj, qty, isRTL } = useLanguage();
  const { user, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState(() => user?.currency || localStorage.getItem('lifeos_currency') || 'USD');
  const [customCurrency, setCustomCurrency] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [calorieGoal, setCalorieGoal] = useState(user?.dailyCalorieGoal || 2000);
  const [weightGoal, setWeightGoal] = useState('');
  const [studyMinutesGoal, setStudyMinutesGoal] = useState(user?.dailyStudyMinutesGoal || 120);
  const [exportLoading, setExportLoading] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const effectiveCurrency = (isCustom ? customCurrency.trim().toUpperCase() : currency) || 'USD';

  const showCurrency = (code) => {
    const isListed = CURRENCY_OPTIONS.some((c) => c.code === code);
    setCurrency(isListed ? code : 'CUSTOM');
    setIsCustom(!isListed);
    setCustomCurrency(isListed ? '' : code);
  };

  // The address says which part is open: /settings#prayer. Without one, a phone
  // shows the list of parts and a wide screen the first part beside it.
  const { hash } = useLocation();
  const [{ city }] = usePrayerSettings();
  const chosen = hash === '#verses' ? 'notifications' : hash.slice(1);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [hash]);

  // What is saved now. Changes from another device are shown, but a field that
  // no longer has its saved value is being edited here and is left alone.
  const given = useRef(null);
  useEffect(() => {
    const next = {
      name: user?.name || '',
      calorieGoal: user?.dailyCalorieGoal || 2000,
      studyMinutesGoal: user?.dailyStudyMinutesGoal || 120,
      currency: (user?.currency || localStorage.getItem('lifeos_currency') || 'USD').toUpperCase(),
    };
    const before = given.current;
    given.current = next;
    const update = (key, shown, set) => {
      if (!before || String(shown) === String(before[key])) set(next[key]);
    };
    update('name', name, setName);
    update('calorieGoal', calorieGoal, setCalorieGoal);
    update('studyMinutesGoal', studyMinutesGoal, setStudyMinutesGoal);
    update('currency', effectiveCurrency, showCurrency);
    // Only when the account changes, not while typing.
  }, [user]);

  // The goal weight is the same one the workout planner uses.
  const givenWeightGoal = useRef('');
  const loadWeightGoal = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/body');
      const next = data.targetWeightKg ?? '';
      const before = givenWeightGoal.current;
      givenWeightGoal.current = next;
      setWeightGoal((shown) => (String(shown) === String(before) ? next : shown));
    } catch (err) {
      console.error('Failed to load the goal weight', err);
    }
  }, [user]);
  useEffect(() => {
    loadWeightGoal();
  }, [loadWeightGoal]);
  useSyncRefresh(loadWeightGoal);

  // What was changed here and can be saved, as { profile, weight }.
  const findChanges = () => {
    const saved = given.current;
    const profile = {};
    if (!saved) return { profile };
    if (name.trim() && name.trim() !== saved.name) profile.name = name.trim();
    if (inRange(calorieGoal, GOALS.calories) && Number(calorieGoal) !== saved.calorieGoal) profile.dailyCalorieGoal = Number(calorieGoal);
    if (inRange(studyMinutesGoal, GOALS.study) && Number(studyMinutesGoal) !== saved.studyMinutesGoal) {
      profile.dailyStudyMinutesGoal = Number(studyMinutesGoal);
    }
    const code = isCustom ? customCurrency.trim().toUpperCase() : currency;
    if (/^[A-Z]{3,6}$/.test(code) && code !== 'CUSTOM' && code !== saved.currency) profile.currency = code;
    const weightChanged =
      String(weightGoal) !== String(givenWeightGoal.current) && (weightGoal === '' || inRange(weightGoal, GOALS.weight));
    return { profile, ...(weightChanged && { weight: weightGoal === '' ? null : Number(weightGoal) }) };
  };

  const saveChanges = async () => {
    const { profile, weight } = findChanges();
    const hasProfile = Object.keys(profile).length > 0;
    if (!hasProfile && weight === undefined) return;

    if (!user) {
      if (profile.currency) localStorage.setItem('lifeos_currency', profile.currency);
      given.current = {
        name: profile.name ?? given.current.name,
        calorieGoal: profile.dailyCalorieGoal ?? given.current.calorieGoal,
        studyMinutesGoal: profile.dailyStudyMinutesGoal ?? given.current.studyMinutesGoal,
        currency: profile.currency ?? given.current.currency,
      };
      if (weight !== undefined) givenWeightGoal.current = weight ?? '';
      notifyGuestAction();
      return;
    }

    try {
      if (weight !== undefined) {
        const { data } = await api.put('/body', { targetWeightKg: weight });
        givenWeightGoal.current = data.targetWeightKg ?? '';
      }
      if (hasProfile) await updateUser(profile);
      setSaveFailed(false);
      showSuccessToast(t('settings.savedSuccessfully'));
    } catch (err) {
      console.error('Failed to save the settings', err);
      setSaveFailed(true);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  // Saves shortly after the last change, one save at a time, and at once when
  // the page is left.
  const latest = useRef(saveChanges);
  latest.current = saveChanges;
  const queue = useRef(Promise.resolve());
  const save = useCallback(() => {
    queue.current = queue.current.then(() => latest.current());
  }, []);
  useEffect(() => {
    const id = window.setTimeout(save, 900);
    return () => window.clearTimeout(id);
  }, [name, currency, customCurrency, isCustom, calorieGoal, studyMinutesGoal, weightGoal, save]);
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      save();
    };
  }, [save]);

  // A field left empty or out of range goes back to what is saved.
  const settle = () => {
    if (!name.trim()) setName(given.current.name);
    if (!inRange(calorieGoal, GOALS.calories)) setCalorieGoal(given.current.calorieGoal);
    if (!inRange(studyMinutesGoal, GOALS.study)) setStudyMinutesGoal(given.current.studyMinutesGoal);
    if (weightGoal !== '' && !inRange(weightGoal, GOALS.weight)) setWeightGoal(givenWeightGoal.current);
  };

  const handleExportData = async () => {
    if (!user) {
      showLoginRequired();
      return;
    }

    setExportLoading(true);
    try {
      const res = await api.get('/backup/export');
      const dataStr =
        'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(res.data, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute(
        'download',
        `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showSuccessToast(t('toast.backupReady'));
    } catch (err) {
      console.error('Failed to export data', err);
      notifyError(err, t('toast.exportFailed'));
    } finally {
      setExportLoading(false);
    }
  };

  const section = SECTIONS.find(({ id }) => id === chosen)?.id ?? null;
  const shown = section ?? SECTIONS[0].id;
  const prayerCity = cityFor(city);
  const themeName = { light: 'settings.lightTheme', dark: 'settings.darkTheme', system: 'settings.systemDefault' }[theme];
  const list = (...parts) => parts.filter(Boolean).join(between(language));

  // What each part is set to now.
  const hints = {
    general: list(t(themeName), currentLangObj.nativeName, currencyName(effectiveCurrency, language)),
    goals: list(qty(Number(calorieGoal) || 0, 'kcal'), formatDuration(studyMinutesGoal, language)),
    prayer: prayerCity ? cityName(prayerCity, language) : t('prayer.cityPlaceholder'),
    notifications: t('settings.sections.notificationsHint'),
    account: user ? user.email : t('more.guestHint'),
  };
  const Back = isRTL ? ChevronRight : ChevronLeft;

  return (
    <div className="animate-fade-in max-w-5xl mx-auto flex flex-col gap-5">
      <h1 className={`font-heading text-[2rem] sm:text-[2.5rem] leading-[1.05] font-extrabold tracking-tight text-primary ${section ? 'hidden lg:block' : ''}`}>
        {t('settings.title')}
      </h1>

      {saveFailed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]">
          <span className="text-sm font-semibold">{t('settings.notSaved')}</span>
          <Button variant="secondary" size="sm" onClick={save}>{t('settings.tryAgain')}</Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[19rem_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
        <nav aria-label={t('settings.title')} className={`flex-col gap-4 ${section ? 'hidden lg:flex' : 'flex'}`}>
          <ul className={GROUP}>
            {SECTIONS.map(({ id, icon }) => (
              <Row key={id} to={`#${id}`} icon={icon} title={t(`settings.sections.${id}`)} hint={hints[id]} current={shown === id} />
            ))}
          </ul>
          <ul className={GROUP}>
            {!isNativeApp && <Row to={DOWNLOAD_PATH} icon={Download} title={t('nav.download')} />}
            <Row to="/developer" icon={Code2} title={t('settings.aboutTheCreator')} hint={t('settings.aboutTheCreatorSubtitle')} />
          </ul>
        </nav>

        <div onBlur={settle} className={`flex-col gap-4 min-w-0 ${section ? 'flex' : 'hidden lg:flex'}`}>
          <Link to="/settings" className="lg:hidden inline-flex items-center gap-1 min-h-11 -ms-1 self-start text-[15px] font-bold text-accent no-underline">
            <Back className="w-5 h-5" aria-hidden="true" />
            {t('settings.title')}
          </Link>
          <div className="px-1">
            <h2 className="text-2xl font-extrabold tracking-tight text-primary">{t(`settings.sections.${shown}`)}</h2>
            <p className="text-sm text-muted mt-1">{t('settings.autosave')}</p>
          </div>

          {shown === 'general' && (
            <Tile>
              <Choices
                label={t('settings.themeAppearance')}
                as="segment"
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'light', label: t('settings.lightTheme') },
                  { value: 'dark', label: t('settings.darkTheme') },
                  { value: 'system', label: t('settings.systemDefault') },
                ]}
              />
              <Choices
                label={t('settings.language')}
                as="segment"
                value={language}
                onChange={setLanguage}
                options={supportedLanguages.map((lang) => ({ value: lang.code, label: lang.nativeName }))}
              />
              <Field label={t('settings.defaultCurrency')} hint={t('settings.amountsLook').replace('{amount}', formatMoney(2500, effectiveCurrency, language))}>
                <select
                  value={isCustom ? 'CUSTOM' : currency}
                  onChange={(e) => {
                    setIsCustom(e.target.value === 'CUSTOM');
                    if (e.target.value !== 'CUSTOM') setCurrency(e.target.value);
                  }}
                  className="select-base"
                >
                  {CURRENCY_OPTIONS.map((c) => <option key={c.code} value={c.code}>{c.flag} {currencyLabel(c.code, language)}</option>)}
                  <option value="CUSTOM">{t('settings.customCurrencyOption')}</option>
                </select>
              </Field>
              {isCustom && (
                <Field label={t('settings.customCurrencyCode')}>
                  <input type="text" maxLength={6} placeholder={t('settings.customCurrencyPlaceholder')} value={customCurrency} onChange={(e) => setCustomCurrency(e.target.value.toUpperCase())} className="input-base uppercase" />
                </Field>
              )}
            </Tile>
          )}

          {shown === 'goals' && (
            <Tile>
              <NumberField label={t('settings.calorieBudget')} hint={t('settings.perDay')} unit={t('units.kcalShort')} min={GOALS.calories[0]} max={GOALS.calories[1]} stepBy={50} step="1" value={calorieGoal} onChange={setCalorieGoal} />
              <NumberField label={t('settings.dailyStudyTarget')} hint={t('settings.studyPerDay').replace('{time}', formatDuration(studyMinutesGoal, language))} unit={t('common.minutes')} min={GOALS.study[0]} max={GOALS.study[1]} stepBy={15} step="1" value={studyMinutesGoal} onChange={setStudyMinutesGoal} />
              <NumberField label={t('settings.targetWeight')} hint={t('settings.targetWeightHint')} optional unit={t('units.kgShort')} min={GOALS.weight[0]} max={GOALS.weight[1]} stepBy={weightGoal === '' ? undefined : 0.5} step="0.1" value={weightGoal} onChange={setWeightGoal} />
            </Tile>
          )}

          {shown === 'prayer' && <PrayerSettingsCard />}

          {shown === 'notifications' && (
            <>
              <VerseSettingsCard />
              <RemindersCard />
            </>
          )}

          {shown === 'account' && (
            <>
              {user ? (
                <AccountCard name={name} onName={setName} />
              ) : (
                <Tile>
                  <Meta>{t('more.guestHint')}</Meta>
                  <Link to="/login" className={`${pill.base} ${pill.primary} no-underline self-start`}>{t('common.signIn')}</Link>
                </Tile>
              )}
              <Tile title={t('settings.dataOwnershipBackup')}>
                <Meta className="-mt-3">{t('settings.dataOwnershipSubtitle')}</Meta>
                <Button variant="secondary" className="self-start !bg-subtle" icon={Download} loading={exportLoading} onClick={handleExportData}>
                  {t('settings.exportAllDataBtn')}
                </Button>
              </Tile>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
