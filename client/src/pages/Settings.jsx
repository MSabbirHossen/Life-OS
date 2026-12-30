import React, { useState, useCallback, useEffect, useRef } from 'react';
import { BentoHeader } from '../components/Bento';
import { Card } from '../components/Card';
import { AccountCard } from '../components/AccountCard';
import { Button } from '../components/Button';
import { NumberBox } from '../components/LocalInputs';
import { currencyLabel, currencyName } from '../utils/locale';
import { formatDuration, formatMoney } from '../utils/hijri';
import { Badge } from '../components/Badge';
import { PrayerSettingsCard } from '../components/PrayerSettingsCard';
import { RemindersCard } from '../components/RemindersCard';
import { VerseSettingsCard } from '../components/VerseSettingsCard';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { canNotify } from '../utils/notifications';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../utils/api';
import { notifyError, showSuccessToast, notifyGuestAction, showLoginRequired } from '../utils/alerts';
import { Link, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  Monitor,
  Target,
  Download,
  Code2,
  ExternalLink,
  Coins,
  Globe,
  Check,
  Flame,
  Scale,
  BookOpen,
  Wallet,
  Palette,
} from 'lucide-react';

const CURRENCY_OPTIONS = [
  { code: 'USD', symbol: '$', flag: '🇺🇸' },
  { code: 'BDT', symbol: '৳', flag: '🇧🇩' },
  { code: 'SAR', symbol: '﷼', flag: '🇸🇦' },
  { code: 'EUR', symbol: '€', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', flag: '🇬🇧' },
  { code: 'AED', symbol: 'د.إ', flag: '🇦🇪' },
  { code: 'INR', symbol: '₹', flag: '🇮🇳' },
  { code: 'CAD', symbol: '$', flag: '🇨🇦' },
  { code: 'AUD', symbol: '$', flag: '🇦🇺' },
  { code: 'QAR', symbol: '﷼', flag: '🇶🇦' },
  { code: 'MYR', symbol: 'RM', flag: '🇲🇾' },
  { code: 'TRY', symbol: '₺', flag: '🇹🇷' },
  { code: 'JPY', symbol: '¥', flag: '🇯🇵' },
  { code: 'KWD', symbol: 'د.ك', flag: '🇰🇼' },
  { code: 'OMR', symbol: '﷼', flag: '🇴🇲' },
  { code: 'PKR', symbol: '₨', flag: '🇵🇰' },
];

const LANGUAGE_OPTIONS = [
  {
    code: 'en',
    nativeLabel: 'English',
    badgeCode: 'EN',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-500/15',
    badgeText: 'text-blue-600 dark:text-blue-400',
  },
  {
    code: 'bn',
    nativeLabel: 'বাংলা',
    badgeCode: 'বাং',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    badgeText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    code: 'ar',
    nativeLabel: 'العربية',
    badgeCode: 'ع',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-500/15',
    badgeText: 'text-amber-600 dark:text-amber-400',
  },
];

// What the goals can be; anything else isn't saved.
const GOALS = { calories: [500, 10000], study: [1, 1440], weight: [20, 400] };
const inRange = (value, [low, high]) => value !== '' && Number(value) >= low && Number(value) <= high;

export const Settings = () => {
  const { t, language, setLanguage, num } = useLanguage();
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

  // The verse page links to its reminders here.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== '#verses') return undefined;
    const id = window.setTimeout(() => document.getElementById('verses')?.scrollIntoView({ block: 'start' }), 100);
    return () => window.clearTimeout(id);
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

  return (
    <div className="space-y-5 animate-fade-in max-w-6xl mx-auto pb-8">
      <BentoHeader
        title={t('settings.title', 'Settings')}
        subtitle={t('settings.autosave')}
        actions={saveFailed && <Button variant="secondary" onClick={save}>{t('settings.notSaved')}</Button>}
      />

      <div onBlur={settle}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Appearance, Language, Profile & Data (col-span-6) */}
          <div className="lg:col-span-6 space-y-5">
            {/* 1. Theme Appearance (Compact Segmented) */}
            <Card
              title={t('settings.themeAppearance')}
              subtitle={t('settings.themeAppearanceSubtitle')}
              icon={Palette}
              headerClassName="pb-2.5"
            >
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-12 py-2.5 px-2 rounded-2xl transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 font-semibold text-[13px] sm:text-sm text-center leading-tight ${
                    theme === 'light'
                      ? 'bg-accent text-[var(--color-on-accent)]'
                      : 'bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>{t('settings.lightTheme')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-12 py-2.5 px-2 rounded-2xl transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 font-semibold text-[13px] sm:text-sm text-center leading-tight ${
                    theme === 'dark'
                      ? 'bg-accent text-[var(--color-on-accent)]'
                      : 'bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>{t('settings.darkTheme')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme('system')}
                  className={`min-h-12 py-2.5 px-2 rounded-2xl transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 font-semibold text-[13px] sm:text-sm text-center leading-tight ${
                    theme === 'system'
                      ? 'bg-accent text-[var(--color-on-accent)]'
                      : 'bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                  <span>{t('settings.systemDefault')}</span>
                </button>
              </div>
            </Card>

            {/* 2. Language & Localization (Compact Grid) */}
            <Card
              title={t('settings.language')}
              subtitle={t('settings.switchLanguageSubtitle')}
              icon={Globe}
              headerClassName="pb-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {LANGUAGE_OPTIONS.map((lang) => {
                  const isSelected = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className={`p-3 rounded-2xl transition-colors duration-150 cursor-pointer flex items-center justify-between gap-2 text-start ${
                        isSelected
                          ? 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]'
                          : 'bg-subtle text-secondary hover:text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                            isSelected
                              ? 'bg-accent text-[var(--color-on-accent)]'
                              : 'bg-surface text-primary'
                          }`}
                        >
                          {lang.badgeCode}
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-bold block truncate text-primary">
                            {lang.nativeLabel}
                          </span>
                          <span className="text-xs text-secondary block truncate">
                            {t(`common.languages.${lang.code}`)}
                          </span>
                        </div>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-accent text-[var(--color-on-accent)] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>

            <PrayerSettingsCard />

            {canNotify && <div id="verses" className="scroll-mt-24"><VerseSettingsCard /></div>}

            {canNotify && <RemindersCard />}

          </div>

          {/* RIGHT COLUMN: targets, currency, profile, backup and about */}
          <div className="lg:col-span-6 space-y-5">
            {/* Daily Target Goals Card */}
            <Card
              title={t('settings.dailyTargetsBaselines')}
              subtitle={t('settings.dailyTargetsSubtitle')}
              icon={Target}
              headerClassName="pb-2.5"
            >
              <div className="space-y-3">
                {/* 1.1 Calorie Target */}
                <div className="p-4 rounded-xl bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.calorieBudget')}
                      </h4>
                      <span className="text-[13px] opacity-80">{t('settings.perDay')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <NumberBox
                        min="500"
                        max="10000"
                        step="1"
                        value={calorieGoal}
                        onChange={setCalorieGoal}
                        className="input-base !bg-surface text-sm font-extrabold pe-12 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        {t('units.kcalShort')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1800, 2000, 2400].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCalorieGoal(preset)}
                          className={`h-9 min-w-[2.75rem] px-2.5 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                            Number(calorieGoal) === preset
                              ? 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]'
                              : 'bg-surface/70 hover:bg-surface'
                          }`}
                        >
                          {num(preset)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 1.2 Target Weight */}
                <div className="p-4 rounded-xl bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.targetWeight')}
                      </h4>
                      <span className="text-[13px] opacity-80">{t('settings.targetWeightHint')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <NumberBox
                        step="0.1"
                        min="20"
                        max="400"
                        value={weightGoal}
                        onChange={setWeightGoal}
                        className="input-base !bg-surface text-sm font-extrabold pe-10 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        {t('units.kgShort')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 1.3 Daily Study Target */}
                <div className="p-4 rounded-xl bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.dailyStudyTarget')}
                      </h4>
                      <span className="text-[13px] opacity-80">
                        {t('settings.studyPerDay').replace('{time}', formatDuration(studyMinutesGoal, language))}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <NumberBox
                        min="1"
                        max="1440"
                        step="1"
                        value={studyMinutesGoal}
                        onChange={setStudyMinutesGoal}
                        className="input-base !bg-surface text-sm font-extrabold pe-12 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        {t('common.minutes')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[60, 120, 180].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setStudyMinutesGoal(preset)}
                          className={`h-9 min-w-[2.75rem] px-2.5 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                            Number(studyMinutesGoal) === preset
                              ? 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]'
                              : 'bg-surface/70 hover:bg-surface'
                          }`}
                        >
                          {formatDuration(preset, language)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Default Currency & Financial Preferences Card */}
            <Card
              title={t('settings.defaultCurrency')}
              subtitle={t('settings.defaultCurrencySubtitle')}
              icon={Coins}
              headerClassName="pb-2.5"
            >
              <div className="space-y-3.5">
                {/* Live Financial Formatting Preview Banner */}
                <div className="p-4 rounded-xl bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[13px] font-semibold opacity-80 block">
                        {t('settings.financialFormattingPreview')}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
                        <span className="font-heading text-xl font-extrabold">
                          {formatMoney(2500, effectiveCurrency, language)}
                        </span>
                        <span className="text-xs font-bold text-[var(--tone-coral-fg)] bg-[var(--tone-coral-bg)] px-2 py-0.5 rounded-full">
                          {t('settings.expenseSample')} {formatMoney(150, effectiveCurrency, language)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-bold bg-surface/70 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {currencyName(effectiveCurrency, language)}
                  </span>
                </div>

                {/* Quick Currency Selection 4x2 Grid */}
                <div>
                  <label className="block text-[13px] font-semibold text-secondary mb-1.5">
                    {t('settings.commonCurrencies')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {CURRENCY_OPTIONS.slice(0, 8).map((curr) => {
                      const isSelected = !isCustom && currency === curr.code;
                      return (
                        <button
                          key={curr.code}
                          type="button"
                          onClick={() => {
                            setCurrency(curr.code);
                            setIsCustom(false);
                          }}
                          className={`relative p-3 rounded-2xl text-start transition-colors duration-150 cursor-pointer flex flex-col justify-between select-none ${
                            isSelected
                              ? 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]'
                              : 'bg-subtle hover:bg-[var(--color-surface-active)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <div className="flex items-center gap-1">
                              <span className="text-sm leading-none" role="img" aria-hidden="true">
                                {curr.flag}
                              </span>
                              <span className={`text-sm font-extrabold ${isSelected ? '' : 'text-primary'}`}>
                                {language === 'en' ? curr.code : curr.symbol}
                              </span>
                            </div>
                            {language === 'en' && (
                              <span className="text-xs font-bold text-secondary">
                                {curr.symbol}
                              </span>
                            )}
                          </div>

                          <span className="text-xs text-secondary font-medium block truncate">
                            {currencyName(curr.code, language)}
                          </span>

                          {isSelected && (
                            <div className="absolute -top-1 -end-1 w-5 h-5 rounded-full bg-accent text-[var(--color-on-accent)] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dropdown / Custom Currency */}
                <div className="p-3 rounded-2xl bg-subtle space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-semibold text-secondary mb-1 flex items-center gap-1">
                        <Globe className="w-3 h-3 text-accent" />
                        {t('settings.allGlobalCurrencies')}
                      </label>
                      <select
                        value={isCustom ? 'CUSTOM' : currency}
                        onChange={(e) => {
                          if (e.target.value === 'CUSTOM') {
                            setIsCustom(true);
                          } else {
                            setIsCustom(false);
                            setCurrency(e.target.value);
                          }
                        }}
                        className="select-base !bg-surface font-semibold"
                      >
                        {CURRENCY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {currencyLabel(c.code, language)}
                          </option>
                        ))}
                        <option value="CUSTOM">{t('settings.customCurrencyOption')}</option>
                      </select>
                    </div>

                    {isCustom ? (
                      <div className="animate-fade-in">
                        <label className="block text-[13px] font-semibold text-secondary mb-1">
                          {t('settings.customCurrencyCode')}
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          placeholder={t('settings.customCurrencyPlaceholder')}
                          value={customCurrency}
                          onChange={(e) => setCustomCurrency(e.target.value.toUpperCase())}
                          className="input-base !bg-surface font-mono uppercase font-bold"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col justify-center">
                        <span className="text-[13px] font-bold text-secondary">
                          {t('settings.shownAs')}
                        </span>
                        <span className="text-[13px] text-muted mt-0.5">
                          <strong className="text-primary">{currencyName(effectiveCurrency, language)}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            <AccountCard name={name} onName={setName} />

            {/* Data Ownership & Backup Card */}
            <Card
              title={t('settings.dataOwnershipBackup')}
              subtitle={t('settings.dataOwnershipSubtitle')}
              icon={Download}
              headerClassName="pb-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-subtle">
                <div>
                  <span className="text-sm font-bold text-primary block">{t('settings.fullDatabaseBackup')}</span>
                  <p className="text-[13px] text-secondary mt-0.5 max-w-sm">
                    {t('settings.fullDatabaseBackupDesc')}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={Download}
                  loading={exportLoading}
                  onClick={handleExportData}
                  className="w-full sm:w-auto shrink-0 font-bold"
                >
                  {t('settings.exportAllDataBtn')}
                </Button>
              </div>
            </Card>

            {/* Creator & Developer Info Card */}
            <Card
              title={t('settings.aboutTheCreator')}
              subtitle={t('settings.aboutTheCreatorSubtitle')}
              icon={Code2}
              headerClassName="pb-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-subtle">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)] font-heading flex items-center justify-center font-extrabold text-sm shrink-0">
                    {t('developer.initials')}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-primary">{t('developer.name')}</span>
                      <Badge variant="purple" size="xs">{t('settings.partTimeCoder')}</Badge>
                    </div>
                    <p className="text-[13px] text-secondary mt-0.5">
                      {t('settings.creatorBio')}
                    </p>
                  </div>
                </div>
                <Link to="/developer">
                  <Button type="button" variant="secondary" size="sm" icon={ExternalLink} className="w-full sm:w-auto shrink-0 text-xs font-bold">
                    {t('settings.developerHubLinks')}
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
