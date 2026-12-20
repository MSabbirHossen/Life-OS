import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { FastingTimer } from '../components/FastingTimer';
import { GuidedReflectionModal } from '../components/GuidedReflectionModal';
import { LoadingScreen } from '../components/LoadingScreen';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { showSuccessToast, notifyError, notifyGuestAction } from '../utils/alerts';
import { getFormattedDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { RefreshCw, Eye, EyeOff, ArrowRight, ArrowLeft, Plus } from 'lucide-react';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const SALAH_CYCLE = ['pending', 'onTime', 'jamaah', 'late', 'missed', 'qada'];
const EMPTY_SALAH = { Fajr: 'pending', Dhuhr: 'pending', Asr: 'pending', Maghrib: 'pending', Isha: 'pending' };

// Status → label key, English fallback, and how the prayer button looks.
const SALAH_STATUS = {
  pending: { key: 'today.status.pending', fallback: 'Tap when prayed', tone: 'idle' },
  onTime: { key: 'today.status.onTime', fallback: 'On time', tone: 'done' },
  jamaah: { key: 'today.status.jamaah', fallback: "Jama'ah", tone: 'done' },
  late: { key: 'today.status.late', fallback: 'Late', tone: 'late' },
  missed: { key: 'today.status.missed', fallback: 'Missed', tone: 'missed' },
  qada: { key: 'today.status.qada', fallback: 'Qada', tone: 'late' },
};

const SALAH_TONES = {
  idle: 'bg-white/10 text-[var(--tile-ink-muted)] hover:bg-white/15',
  done: 'bg-[#0F7A6B] text-white',
  late: 'bg-[#F0A85A] text-[#3A1E05]',
  missed: 'bg-[#F2876F] text-[#3A0F05]',
};

// Time-category bar colours (light enough on both themes).
const CATEGORY_COLORS = ['#4B3FD1', '#0F7A6B', '#D4562A', '#8F84F5', '#B8640F', '#0E7C9E', '#9792B0'];

const isPrayed = (status) => status !== 'pending' && status !== 'missed';

// Hijri date in the reader's language, or '' where the browser lacks the
// Islamic calendar.
const formatHijri = (dateStr, lang) => {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    // Drop the era ("AH") so every language reads cleanly.
    return new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
      .formatToParts(new Date(y, m - 1, d))
      .filter((p) => p.type !== 'era')
      .map((p) => p.value)
      .join('')
      .replace(/[\s,،]+$/, '')
      .trim();
  } catch {
    return '';
  }
};

const formatLongDate = (dateStr, lang, opts) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang, opts);
};

const formatMinutes = (mins) => `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;

const formatMoney = (amount, currency, lang) => {
  try {
    return new Intl.NumberFormat(lang, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
};

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const TILE_TONES = {
  plain: 'bg-surface card-shadow text-primary',
  ink: 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

// One bento tile. `blurred` hides its numbers behind a privacy blur; the eye
// button toggles that for this tile alone.
const Tile = ({ tone = 'plain', className = '', title, link, linkLabel, blurred, onToggleBlur, blurLabel, children }) => {
  const { isRTL } = useLanguage();
  const Arrow = isRTL ? ArrowLeft : ArrowRight;
  return (
    <section className={`relative rounded-[28px] p-5 sm:p-6 flex flex-col gap-4 min-w-0 ${TILE_TONES[tone]} ${className}`}>
      {(title || link || onToggleBlur) && (
        <div className="flex items-center justify-between gap-3 min-h-8">
          {title && <h2 className="text-lg font-bold leading-tight">{title}</h2>}
          <div className="flex items-center gap-1 ms-auto">
            {link && (
              <Link
                to={link}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-[13px] font-semibold opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition no-underline text-inherit"
              >
                {linkLabel}
                <Arrow className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
            {onToggleBlur && (
              <button
                type="button"
                onClick={onToggleBlur}
                className="w-8 h-8 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                aria-label={blurLabel}
                aria-pressed={blurred}
                title={blurLabel}
              >
                {blurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      )}
      <div className={`flex flex-col gap-4 flex-1 transition-[filter] ${blurred ? 'blur-md select-none pointer-events-none' : ''}`} aria-hidden={blurred || undefined}>
        {children}
      </div>
    </section>
  );
};

const Ring = ({ radius, value, color, track }) => {
  const c = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <>
      <circle cx="100" cy="100" r={radius} fill="none" stroke={track} strokeWidth="16" />
      {pct > 0 && (
      <circle
        cx="100"
        cy="100"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="16"
        strokeLinecap="round"
        strokeDasharray={`${(c * pct).toFixed(1)} ${c.toFixed(1)}`}
        transform="rotate(-90 100 100)"
        style={{ transition: 'stroke-dasharray .6s cubic-bezier(.16,1,.3,1)' }}
      />
      )}
    </>
  );
};

const Big = ({ children, className = '' }) => (
  <span className={`font-heading text-[2.25rem] leading-none font-extrabold tracking-tight ${className}`}>{children}</span>
);

const Meta = ({ children }) => <span className="text-sm opacity-80">{children}</span>;

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export const Dashboard = ({ selectedDate }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const activeDate = selectedDate || getFormattedDate();
  const summaryKey = `/dashboard/summary?date=${activeDate}`;

  const [data, setData] = useState(() => getLocalCache(summaryKey)?.data || null);
  const [todayFast, setTodayFast] = useState(() => getLocalCache(`/islamic/fasts?date=${activeDate}`)?.data?.[0] || null);
  const [fastingSummary, setFastingSummary] = useState(() => getLocalCache('/islamic/fasts/summary')?.data || null);
  const [salahMap, setSalahMap] = useState(() => getLocalCache(summaryKey)?.data?.summary?.salah?.prayerMap || EMPTY_SALAH);
  const [loading, setLoading] = useState(() => !getLocalCache(summaryKey));
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [isReflectionModalOpen, setIsReflectionModalOpen] = useState(false);

  // Privacy blur: one switch for the page, plus per-tile overrides.
  const [isPageBlurred, setIsPageBlurred] = useState(() => localStorage.getItem('lifeos_blur_dashboard') === 'true');
  const [blurredTiles, setBlurredTiles] = useState({});
  const togglePageBlur = () => {
    const next = !isPageBlurred;
    setIsPageBlurred(next);
    localStorage.setItem('lifeos_blur_dashboard', String(next));
    setBlurredTiles({});
  };
  const isBlurred = (id) => blurredTiles[id] ?? isPageBlurred;
  const toggleTileBlur = (id) => setBlurredTiles((prev) => ({ ...prev, [id]: !(prev[id] ?? isPageBlurred) }));
  const blurProps = (id) => ({
    blurred: isBlurred(id),
    onToggleBlur: () => toggleTileBlur(id),
    blurLabel: isBlurred(id) ? t('today.show', 'Show') : t('today.hide', 'Hide'),
  });

  const fetchDashboardData = useCallback(
    async (isSilent = false) => {
      const cached = getLocalCache(`/dashboard/summary?date=${activeDate}`);
      if (!cached && !isSilent) setLoading(true);
      else setRefreshing(true);

      try {
        const [res, fastRes, fastSummaryRes] = await Promise.all([
          api.get(`/dashboard/summary?date=${activeDate}`),
          api.get(`/islamic/fasts?date=${activeDate}`).catch(() => ({ data: [] })),
          api.get('/islamic/fasts/summary').catch(() => ({ data: null })),
        ]);
        setLocalCache(`/dashboard/summary?date=${activeDate}`, res.data);
        if (fastRes.data) setLocalCache(`/islamic/fasts?date=${activeDate}`, fastRes.data);
        if (fastSummaryRes.data) setLocalCache('/islamic/fasts/summary', fastSummaryRes.data);

        setData(res.data);
        setSalahMap(res.data?.summary?.salah?.prayerMap || EMPTY_SALAH);
        setTodayFast(fastRes.data?.[0] || null);
        setFastingSummary(fastSummaryRes.data || null);
        setLoadError(false);
      } catch (err) {
        console.error('Failed to fetch dashboard summary', err);
        setLoadError(isLoadFailure(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDate]
  );

  useEffect(() => {
    fetchDashboardData();
    const handleFocus = () => fetchDashboardData(true);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchDashboardData]);

  // One tap moves a prayer to its next status (optimistic).
  const handleCycleSalah = async (prayerName) => {
    const current = salahMap[prayerName] || 'pending';
    const next = SALAH_CYCLE[(SALAH_CYCLE.indexOf(current) + 1) % SALAH_CYCLE.length];
    const nextLabel = SALAH_STATUS[next].fallback;
    setSalahMap((prev) => ({ ...prev, [prayerName]: next }));

    if (!user) {
      notifyStreakUpdate();
      notifyGuestAction(`${prayerName} prayer`, `set to ${nextLabel}`);
      return;
    }
    try {
      await api.post('/islamic/salah', { date: activeDate, prayerName, salah: prayerName, status: next });
      notifyStreakUpdate();
      showSuccessToast(`${prayerName} set to ${nextLabel}`, 'Prayer Log');
    } catch (err) {
      console.error('Failed to update prayer status', err);
      notifyError(err, 'Failed to update prayer status');
    } finally {
      fetchDashboardData(true);
    }
  };

  const handleToggleFastToday = async (newStatus, defaultType = 'nafl') => {
    if (!user) {
      setTodayFast(newStatus === 'none' ? null : { _id: `guest-fast-${Date.now()}`, date: activeDate, type: defaultType, status: newStatus });
      notifyStreakUpdate();
      notifyGuestAction('Fasting status', `set to ${newStatus}`);
      return;
    }
    try {
      if (newStatus === 'none') {
        await api.post('/islamic/fasts', { date: activeDate, status: 'none' });
        setTodayFast(null);
        showSuccessToast('Fasting status cleared for today', 'Fasting Log');
      } else {
        const res = await api.post('/islamic/fasts', {
          date: activeDate,
          type: todayFast?.type || defaultType,
          status: newStatus,
          suhoorTime: todayFast?.suhoorTime || '',
          iftarTime: todayFast?.iftarTime || '',
          notes: todayFast?.notes || '',
        });
        setTodayFast(res.data);
        showSuccessToast(newStatus === 'completed' ? 'Fast logged as Completed! MashaAllah' : `Fast status set to ${newStatus}`, 'Fasting Log');
      }
      const sumRes = await api.get('/islamic/fasts/summary').catch(() => ({ data: null }));
      if (sumRes.data) setFastingSummary(sumRes.data);
    } catch (err) {
      console.error('Failed to toggle fast status', err);
      notifyError(err, 'Failed to toggle fast status');
    }
  };

  if (loading) {
    return <LoadingScreen fullScreen={false} message={t('common.loading', 'Loading...')} />;
  }

  // ---- Derived numbers ----------------------------------------------------
  const summary = data?.summary || {};
  const salahDone = PRAYERS.filter((p) => isPrayed(salahMap[p] || 'pending')).length;
  const habitsActive = summary.habits?.activeCount || 0;
  const habitsDone = summary.habits?.completedTodayCount || 0;
  const studyMinutes = summary.study?.totalMinutes || 0;
  const timeMinutes = summary.time?.totalMinutes || 0;
  const calorieIntake = summary.calories?.intake ?? summary.calories?.consumed ?? 0;
  const calorieBurned = summary.fitness?.caloriesBurned ?? summary.calories?.burned ?? 0;
  const calorieGoal = summary.calories?.goal ?? data?.userGoals?.dailyCalorieGoal ?? 2000;
  const netCalories = summary.calories?.net ?? calorieIntake - calorieBurned;
  const streak = summary.streak?.currentStreak || 0;
  const currency = (summary.finance?.currency || user?.currency || localStorage.getItem('lifeos_currency') || 'USD').toUpperCase();

  const num = (n) => Number(n || 0).toLocaleString(language);

  // "You're X% there": prayers, plus habits when there are any.
  const parts = [salahDone / 5];
  if (habitsActive > 0) parts.push(habitsDone / habitsActive);
  const dayScore = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);

  const isToday = activeDate === getFormattedDate();
  const weekday = formatLongDate(activeDate, language, { weekday: 'long' });
  const headline = (dayScore > 0
    ? t('today.headline', '{day}, you’re {score}% there.')
    : t('today.headlineStart', '{day}. Let’s begin.')
  ).replace('{day}', weekday).replace('{score}', num(dayScore));
  const longDate = formatLongDate(activeDate, language, isToday ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
  const hijri = formatHijri(activeDate, language);

  const timeCategories = Object.entries(summary.time?.byCategory || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  const rings = [
    { id: 'deen', label: t('spaces.deen', 'Deen'), value: salahDone / 5, text: `${num(salahDone)} / ${num(5)} ${t('today.prayers', 'prayers')}`, color: '#0F7A6B', track: 'var(--tone-teal-bg)', r: 84 },
    {
      id: 'growth',
      label: t('spaces.growth', 'Growth'),
      value: habitsActive ? habitsDone / habitsActive : 0,
      text: habitsActive ? `${num(habitsDone)} / ${num(habitsActive)} ${t('today.habits', 'habits')}` : t('today.noHabits', 'No habits yet'),
      color: 'var(--color-accent)',
      track: 'var(--tone-indigo-bg)',
      r: 62,
    },
    {
      id: 'body',
      label: t('spaces.body', 'Body'),
      value: calorieGoal ? calorieIntake / calorieGoal : 0,
      text: `${calorieIntake.toLocaleString(language)} / ${calorieGoal.toLocaleString(language)} kcal`,
      color: '#D4562A',
      track: 'var(--tone-coral-bg)',
      r: 40,
    },
  ];

  const fastStatus = todayFast?.status;
  const fastLabel =
    fastStatus === 'completed'
      ? t('islamic.fastCompletedToday', 'Fast completed today (Alhamdulillah)')
      : fastStatus === 'fasting'
      ? t('islamic.fastingInProgress', 'Fasting in progress today')
      : t('islamic.notFastingToday', 'Not marked as fasting today');

  const pillButton = 'h-11 px-4 rounded-2xl text-sm font-bold cursor-pointer transition-colors';

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Headline */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <h1 className="text-[2rem] sm:text-[2.75rem] leading-[1.05] font-extrabold tracking-tight text-primary text-wrap-balance">
            {headline}
          </h1>
          <p className="text-base text-muted">
            {[longDate, hijri, streak > 0 ? t('today.streakLine', '{n}-day streak').replace('{n}', num(streak)) : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePageBlur}
            aria-pressed={isPageBlurred}
            className={`h-11 px-4 rounded-full text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              isPageBlurred ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]' : 'bg-surface card-shadow text-secondary hover:text-primary'
            }`}
          >
            {isPageBlurred ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {isPageBlurred ? t('today.unblur', 'Show numbers') : t('today.blur', 'Hide numbers')}
          </button>
          <button
            type="button"
            onClick={() => fetchDashboardData(false)}
            className="w-11 h-11 rounded-full bg-surface card-shadow text-secondary hover:text-primary flex items-center justify-center cursor-pointer"
            aria-label={t('today.refresh', 'Refresh')}
            title={t('today.refresh', 'Refresh')}
          >
            {refreshing ? <Logo size="xs" loading /> : <RefreshCw className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {loadError && <LoadErrorNotice onRetry={() => fetchDashboardData(true)} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Rings */}
        <Tile title={t('today.rings', 'Today’s rings')} className="lg:row-span-2" {...blurProps('rings')}>
          <svg viewBox="0 0 200 200" className="w-full max-w-[220px] self-center" role="img" aria-label={rings.map((r) => `${r.label}: ${r.text}`).join(', ')}>
            {rings.map((r) => (
              <Ring key={r.id} radius={r.r} value={r.value} color={r.color} track={r.track} />
            ))}
          </svg>
          <ul className="flex flex-col gap-2.5 mt-auto">
            {rings.map((r) => (
              <li key={r.id} className="flex items-center gap-2.5 text-[15px]">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: r.color }} aria-hidden="true" />
                <span className="font-bold flex-1">{r.label}</span>
                <span className="text-muted text-sm">{r.text}</span>
              </li>
            ))}
          </ul>
        </Tile>

        {/* Salah */}
        <Tile tone="ink" title={t('today.salah', 'Salah')} link="/qada-matrix" linkLabel={t('subnav.qada', 'Qada')} className="sm:col-span-2" {...blurProps('salah')}>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {PRAYERS.map((prayer) => {
              const status = salahMap[prayer] || 'pending';
              const cfg = SALAH_STATUS[status] || SALAH_STATUS.pending;
              return (
                <button
                  key={prayer}
                  type="button"
                  onClick={() => handleCycleSalah(prayer)}
                  className={`min-h-16 rounded-[18px] px-3.5 py-3 flex flex-col items-start justify-center gap-0.5 text-start cursor-pointer transition-colors ${SALAH_TONES[cfg.tone]}`}
                  aria-label={`${t(`dashboard.salah${prayer}`, prayer)}: ${t(cfg.key, cfg.fallback)}`}
                >
                  <span className="font-bold text-base">{t(`dashboard.salah${prayer}`, prayer)}</span>
                  <span className="text-[13px] opacity-90">{t(cfg.key, cfg.fallback)}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[13px] text-[var(--tile-ink-muted)]">{t('today.salahHint', 'Tap a prayer to change its status.')}</p>
        </Tile>

        {/* Streak */}
        <Tile tone="coral" title={t('today.streak', 'Streak')} {...blurProps('streak')}>
          <Big className="text-[3rem]">{t('today.days', '{n} days').replace('{n}', num(streak))}</Big>
          <Meta>
            {summary.streak?.isSecuredToday ? t('today.streakSecured', 'Today counts — keep going.') : t('today.streakOpen', 'Log anything today to keep it.')}
          </Meta>
        </Tile>

        {/* Money */}
        <Tile title={t('spaces.money', 'Money')} link="/finance" linkLabel={t('today.open', 'Open')} {...blurProps('money')}>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-muted">{t('today.spentToday', 'Spent today')}</span>
            <Big>{formatMoney(summary.finance?.expensesToday || 0, currency, language)}</Big>
          </div>
          <Meta>
            {t('today.thisMonth', 'This month')}: {formatMoney(summary.finance?.expensesMonth || 0, currency, language)}
          </Meta>
        </Tile>

        {/* Reflection */}
        <Tile tone="indigo" title={t('today.reflection', 'Tonight’s reflection')} link="/journal" linkLabel={t('spaces.journal', 'Journal')} className="sm:col-span-2" {...blurProps('reflection')}>
          <p className="font-heading text-2xl font-bold leading-snug tracking-tight text-wrap-balance">
            {summary.prompt?.question || t('today.fallbackPrompt', 'What is one intentional choice you made today that your future self will thank you for?')}
          </p>
          {summary.journal?.promptAnswer ? (
            <p className="text-[15px] leading-relaxed bg-surface text-primary rounded-2xl p-4">{summary.journal.promptAnswer}</p>
          ) : (
            <button
              type="button"
              onClick={() => setIsReflectionModalOpen(true)}
              className={`${pillButton} self-start inline-flex items-center gap-2 bg-accent text-[var(--color-on-accent)] hover:opacity-90`}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('today.writeReflection', 'Write your reflection')}
            </button>
          )}
        </Tile>

        {/* Focus & study */}
        <Tile title={t('today.focus', 'Focus & study')} link="/time-tracker" linkLabel={t('spaces.growth', 'Growth')} className="sm:col-span-2" {...blurProps('focus')}>
          <div className="flex flex-wrap gap-x-10 gap-y-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-muted">{t('today.timeLogged', 'Time logged')}</span>
              <Big>{formatMinutes(timeMinutes)}</Big>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-muted">{t('today.study', 'Study')}</span>
              <Big>{formatMinutes(studyMinutes)}</Big>
            </div>
          </div>
          {timeCategories.length > 0 ? (
            <>
              <div className="flex h-3.5 rounded-full overflow-hidden bg-subtle" aria-hidden="true">
                {timeCategories.map(([name, mins], i) => (
                  <span key={name} style={{ width: `${(mins / timeMinutes) * 100}%`, background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                {timeCategories.map(([name, mins], i) => (
                  <li key={name} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[4px]" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} aria-hidden="true" />
                    <span className="font-semibold">{name}</span>
                    <span className="text-muted">{formatMinutes(mins)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Meta>{t('time.noLogs', 'No time logs recorded for today')}</Meta>
          )}
        </Tile>

        {/* Body */}
        <Tile title={t('spaces.body', 'Body')} link="/calories" linkLabel={t('today.open', 'Open')} {...blurProps('body')}>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-muted">{t('today.netKcal', 'Net kcal')}</span>
            <Big>{netCalories.toLocaleString(language)}</Big>
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            {[
              [t('today.eaten', 'Eaten'), `${calorieIntake.toLocaleString(language)} kcal`],
              [t('today.burned', 'Burned'), `${calorieBurned.toLocaleString(language)} kcal`],
              [t('today.workouts', 'Workouts'), num(summary.fitness?.workoutsCount)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-subtle pb-2 last:border-0 last:pb-0">
                <dt className="text-muted">{k}</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </Tile>

        {/* Islamic fasting */}
        <Tile tone="teal" title={t('today.fasting', 'Fasting')} link="/islamic-fasting" linkLabel={t('today.open', 'Open')} {...blurProps('fasting')}>
          <p className="font-heading text-xl font-bold leading-snug">{fastLabel}</p>
          {todayFast?.suhoorTime && todayFast?.iftarTime && (
            <Meta>
              {t('today.suhoor', 'Suhoor')} {todayFast.suhoorTime} · {t('today.iftar', 'Iftar')} {todayFast.iftarTime}
            </Meta>
          )}
          <div className="flex flex-wrap gap-2">
            {!fastStatus || fastStatus === 'none' || fastStatus === 'broken' ? (
              <>
                <button type="button" onClick={() => handleToggleFastToday('fasting', 'nafl')} className={`${pillButton} bg-[#0F7A6B] text-white hover:bg-[#0B5A4F]`}>
                  {t('today.fastToday', 'Fasting today')}
                </button>
                <button type="button" onClick={() => handleToggleFastToday('completed', 'nafl')} className={`${pillButton} bg-surface text-primary hover:bg-subtle`}>
                  {t('today.fastDone', 'Completed')}
                </button>
              </>
            ) : fastStatus === 'fasting' ? (
              <>
                <button type="button" onClick={() => handleToggleFastToday('completed')} className={`${pillButton} bg-[#0F7A6B] text-white hover:bg-[#0B5A4F]`}>
                  {t('today.completeFast', 'Complete (iftar)')}
                </button>
                <button type="button" onClick={() => handleToggleFastToday('none')} className={`${pillButton} bg-surface text-primary hover:bg-subtle`}>
                  {t('today.reset', 'Reset')}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => handleToggleFastToday('none')} className={`${pillButton} bg-surface text-primary hover:bg-subtle`}>
                {t('today.reset', 'Reset')}
              </button>
            )}
          </div>
          <Meta>
            {t('today.fastTotals', '{total} fasts · {sunnah} sunnah · {ramadan} Ramadan')
              .replace('{total}', num(fastingSummary?.totalCompleted))
              .replace('{sunnah}', num(fastingSummary?.sunnahCount))
              .replace('{ramadan}', num(fastingSummary?.ramadanCount))}
          </Meta>
        </Tile>

        {/* Intermittent fasting timer (keeps its own card) */}
        <div className="sm:col-span-2 min-w-0 [&>*]:h-full [&>*]:rounded-[28px]">
          <FastingTimer compact allowBlur isBlurred={isBlurred('fastingTimer')} onToggleBlur={() => toggleTileBlur('fastingTimer')} />
        </div>

        {/* Hadith */}
        <Tile title={t('today.hadith', 'Hadith of the day')} className="sm:col-span-2">
          <blockquote className="font-heading text-xl font-bold leading-snug text-wrap-balance m-0">
            “{t('today.hadithText', 'The most beloved of deeds to Allah are those that are most consistent, even if they are small.')}”
          </blockquote>
          <Meta>{t('today.hadithSource', 'Sahih al-Bukhari and Muslim')}</Meta>
        </Tile>
      </div>

      <GuidedReflectionModal
        isOpen={isReflectionModalOpen}
        onClose={() => setIsReflectionModalOpen(false)}
        selectedDate={activeDate}
        onSaveSuccess={() => fetchDashboardData(true)}
      />
    </div>
  );
};

export default Dashboard;
