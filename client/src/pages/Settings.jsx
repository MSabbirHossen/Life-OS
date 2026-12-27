import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { PrayerSettingsCard } from '../components/PrayerSettingsCard';
import { RemindersCard } from '../components/RemindersCard';
import { VerseSettingsCard } from '../components/VerseSettingsCard';
import { canNotify } from '../utils/notifications';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../utils/api';
import { notifyUpdated, notifyError, showSuccessToast, notifyGuestAction, showLoginRequired } from '../utils/alerts';
import { Link } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  User,
  Sun,
  Moon,
  Monitor,
  Target,
  Download,
  Save,
  CheckCircle2,
  Lock,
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
  { code: 'USD', symbol: '$', name: 'US Dollar', region: 'Global / USA', flag: '🇺🇸' },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', region: 'Bangladesh', flag: '🇧🇩' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', region: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'EUR', symbol: '€', name: 'Euro', region: 'European Union', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'British Pound', region: 'United Kingdom', flag: '🇬🇧' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', region: 'UAE', flag: '🇦🇪' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', region: 'India', flag: '🇮🇳' },
  { code: 'CAD', symbol: '$', name: 'Canadian Dollar', region: 'Canada', flag: '🇨🇦' },
  { code: 'AUD', symbol: '$', name: 'Australian Dollar', region: 'Australia', flag: '🇦🇺' },
  { code: 'QAR', symbol: '﷼', name: 'Qatari Riyal', region: 'Qatar', flag: '🇶🇦' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', region: 'Malaysia', flag: '🇲🇾' },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', region: 'Turkey', flag: '🇹🇷' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', region: 'Japan', flag: '🇯🇵' },
  { code: 'KWD', symbol: 'د.ك', name: 'Kuwaiti Dinar', region: 'Kuwait', flag: '🇰🇼' },
  { code: 'OMR', symbol: '﷼', name: 'Omani Rial', region: 'Oman', flag: '🇴🇲' },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', region: 'Pakistan', flag: '🇵🇰' },
];

const LANGUAGE_OPTIONS = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    subtitle: 'Default (LTR)',
    badgeCode: 'EN',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-500/15',
    badgeText: 'text-blue-600 dark:text-blue-400',
  },
  {
    code: 'bn',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    subtitle: 'Bengali (LTR)',
    fontClass: 'font-bengali',
    badgeCode: 'বাং',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    badgeText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    code: 'ar',
    label: 'Arabic',
    nativeLabel: 'العربية',
    subtitle: 'Arabic (RTL)',
    fontClass: 'font-arabic',
    badgeCode: 'ع',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-500/15',
    badgeText: 'text-amber-600 dark:text-amber-400',
  },
];

export const Settings = () => {
  const { t, language, setLanguage } = useLanguage();
  const { user, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();

  // Profile Form
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');

  // Currency Preference
  const [currency, setCurrency] = useState(() => {
    return user?.currency || localStorage.getItem('lifeos_currency') || 'USD';
  });
  const [customCurrency, setCustomCurrency] = useState('');
  const [isCustom, setIsCustom] = useState(false);

  // Goals Preferences
  const [calorieGoal, setCalorieGoal] = useState(user?.dailyCalorieGoal || 2000);
  const [weightGoal, setWeightGoal] = useState(user?.weightGoal || 70);
  const [studyMinutesGoal, setStudyMinutesGoal] = useState(user?.dailyStudyMinutesGoal || 120);

  // Status message
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  const effectiveCurrency = (isCustom ? customCurrency.trim().toUpperCase() : currency) || 'USD';

  // Shows what was changed on another device, but leaves alone what is being
  // edited here: a field that no longer has the value it was given.
  const given = useRef(null);
  useEffect(() => {
    if (!user) return;
    const next = {
      name: user.name || '',
      email: user.email || '',
      calorieGoal: user.dailyCalorieGoal || 2000,
      weightGoal: user.weightGoal || 70,
      studyMinutesGoal: user.dailyStudyMinutesGoal || 120,
      currency: (user.currency || localStorage.getItem('lifeos_currency') || 'USD').toUpperCase(),
    };
    const before = given.current;
    given.current = next;
    const update = (key, shown, set) => {
      if (!before || String(shown) === String(before[key])) set(next[key]);
    };
    update('name', name, setName);
    update('email', email, setEmail);
    update('calorieGoal', calorieGoal, setCalorieGoal);
    update('weightGoal', weightGoal, setWeightGoal);
    update('studyMinutesGoal', studyMinutesGoal, setStudyMinutesGoal);
    update('currency', effectiveCurrency, (code) => {
      const isListed = CURRENCY_OPTIONS.some((c) => c.code === code);
      setCurrency(isListed ? code : 'CUSTOM');
      setIsCustom(!isListed);
      setCustomCurrency(isListed ? '' : code);
    });
    // Only when the account changes, not while typing.
  }, [user]);

  const handleSaveSettings = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const resolvedCurrency = (isCustom ? customCurrency.trim().toUpperCase() : currency) || 'USD';
    localStorage.setItem('lifeos_currency', resolvedCurrency);

    if (!user) {
      notifyGuestAction();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      return;
    }

    setSaving(true);
    setSaveSuccess(false);

    try {
      const payload = {
        name,
        currency: resolvedCurrency,
        dailyCalorieGoal: Number(calorieGoal),
        weightGoal: Number(weightGoal),
        dailyStudyMinutesGoal: Number(studyMinutesGoal),
      };

      if (updateUser) {
        await updateUser(payload);
      } else {
        await api.put('/auth/profile', payload);
      }

      notifyUpdated('Settings');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update settings', err);
      notifyError(err, 'Failed to update settings');
    } finally {
      setSaving(false);
    }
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
      notifyError(err, 'Failed to export backup data');
    } finally {
      setExportLoading(false);
    }
  };

  const saveButton = (
    <Button type="submit" form="settings-form" variant="primary" size="md" icon={Save} loading={saving} className="font-bold px-5 shrink-0">
      {t('settings.saveAllPreferences')}
    </Button>
  );

  return (
    <div className="space-y-5 animate-fade-in max-w-6xl mx-auto pb-8">
      <BentoHeader
        title={t('settings.title', 'Settings')}
        subtitle={t('settings.subtitle', 'Configure appearance, localization, units, data backups, and account settings.')}
        actions={
          <button type="button" onClick={handleSaveSettings} disabled={saving} className={`${pill.base} ${pill.primary} disabled:opacity-60 max-lg:hidden`}>
            <Save className="w-4 h-4" />
            {t('settings.saveAllPreferences')}
          </button>
        }
      />

      {saveSuccess && (
        <div role="status" className="px-4 py-3 rounded-2xl bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex items-center gap-2 text-sm font-semibold animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {t('settings.savedSuccessfully')}
        </div>
      )}

      <form id="settings-form" onSubmit={handleSaveSettings} className="settings-form space-y-5">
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
                          <span className={`text-sm font-bold block truncate text-primary ${lang.fontClass || ''}`}>
                            {lang.nativeLabel}
                          </span>
                          <span className="text-xs text-secondary block truncate">
                            {lang.label}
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

            {canNotify && <VerseSettingsCard />}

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
                <div className="p-4 rounded-[22px] bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.calorieBudget')}
                      </h4>
                      <span className="text-[13px] opacity-80">Calories per day</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <input
                        type="number"
                        min="0"
                        max="10000"
                        step="1"
                        value={calorieGoal}
                        onChange={(e) => setCalorieGoal(e.target.value)}
                        className="input-base !bg-surface text-sm font-extrabold pe-12 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        kcal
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
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 1.2 Target Weight */}
                <div className="p-4 rounded-[22px] bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.targetWeight')}
                      </h4>
                      <span className="text-[13px] opacity-80">Your goal weight</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="500"
                        value={weightGoal}
                        onChange={(e) => setWeightGoal(e.target.value)}
                        className="input-base !bg-surface text-sm font-extrabold pe-10 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        kg
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[65, 70, 75].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setWeightGoal(preset)}
                          className={`h-9 min-w-[2.75rem] px-2.5 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                            Number(weightGoal) === preset
                              ? 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]'
                              : 'bg-surface/70 hover:bg-surface'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 1.3 Daily Study Target */}
                <div className="p-4 rounded-[22px] bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">
                        {t('settings.dailyStudyTarget')}
                      </h4>
                      <span className="text-[13px] opacity-80">
                        {Math.floor(Number(studyMinutesGoal || 0) / 60)}h {Number(studyMinutesGoal || 0) % 60}m daily
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative w-32">
                      <input
                        type="number"
                        min="0"
                        max="1440"
                        step="1"
                        value={studyMinutesGoal}
                        onChange={(e) => setStudyMinutesGoal(e.target.value)}
                        className="input-base !bg-surface text-sm font-extrabold pe-12 text-end"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-secondary pointer-events-none">
                        mins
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
                          {preset === 60 ? '1h' : preset === 120 ? '2h' : '3h'}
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
                <div className="p-4 rounded-[22px] bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex items-center justify-between gap-3">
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
                          2,500.00 <span>{effectiveCurrency}</span>
                        </span>
                        <span className="text-xs font-bold text-[var(--tone-coral-fg)] bg-[var(--tone-coral-bg)] px-2 py-0.5 rounded-full">
                          {t('settings.expenseSample')} -150.00 {effectiveCurrency}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-bold bg-surface/70 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {effectiveCurrency}
                  </span>
                </div>

                {/* Quick Currency Selection 4x2 Grid */}
                <div>
                  <label className="block text-[13px] font-semibold text-secondary mb-1.5">
                    Common currencies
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
                              <span className="text-sm leading-none" role="img" aria-label={curr.name}>
                                {curr.flag}
                              </span>
                              <span className={`text-sm font-extrabold ${isSelected ? '' : 'text-primary'}`}>
                                {curr.code}
                              </span>
                            </div>
                            <span className="text-xs font-bold text-secondary">
                              {curr.symbol}
                            </span>
                          </div>

                          <span className="text-xs text-secondary font-medium block truncate">
                            {curr.name}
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
                            {c.flag} {c.code} ({c.symbol}) — {c.name}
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
                          placeholder="e.g. CHF, SGD, NZD"
                          value={customCurrency}
                          onChange={(e) => setCustomCurrency(e.target.value.toUpperCase())}
                          className="input-base !bg-surface font-mono uppercase font-bold"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col justify-center">
                        <span className="text-[13px] font-bold text-secondary">
                          Shown as:
                        </span>
                        <span className="text-[13px] text-muted mt-0.5">
                          Amounts are shown in <strong className="text-primary">{effectiveCurrency}</strong>.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            {/* User Profile Card */}
            <Card
              title={t('settings.userProfile')}
              subtitle={t('settings.userProfileSubtitle')}
              icon={User}
              headerClassName="pb-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-secondary mb-1">
                    {t('settings.fullName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-base font-semibold"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[13px] font-semibold text-secondary">
                      {t('settings.emailAddress')}
                    </label>
                    <span className="text-xs font-bold text-muted flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Read-only
                    </span>
                  </div>
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="input-base font-semibold opacity-60 cursor-not-allowed"
                  />
                </div>
              </div>
            </Card>

            <div className="hidden lg:flex p-6 rounded-[28px] bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)] items-center justify-between gap-4">
              <div>
                <span className="font-heading text-lg font-bold block">{t('settings.saveChanges', 'Save changes')}</span>
                <span className="text-sm text-[var(--tile-ink-muted)]">Saves your targets and currency to your account</span>
              </div>
              {saveButton}
            </div>

            {/* Data Ownership & Backup Card */}
            <Card
              title={t('settings.dataOwnershipBackup')}
              subtitle={t('settings.dataOwnershipSubtitle')}
              icon={Download}
              headerClassName="pb-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[22px] bg-subtle">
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[22px] bg-subtle">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)] font-heading flex items-center justify-center font-extrabold text-sm shrink-0">
                    MS
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-primary">MS Hossen</span>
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
      </form>

      {/* Phones: always in reach above the tab bar. On <body>, because the page's
          own animation would stop it from staying put. */}
      {createPortal(
        <div className="settings-save lg:hidden p-2.5 ps-5 rounded-full bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)] flex items-center justify-between gap-4">
          <span className="font-heading text-base font-bold">{t('settings.saveChanges', 'Save changes')}</span>
          {saveButton}
        </div>,
        document.body
      )}
    </div>
  );
};

export default Settings;
