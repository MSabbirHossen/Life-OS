import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Card } from '../components/Card';
import { LogList, LogRow } from '../components/Log';
import { ShowMore } from '../components/ShowMore';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, FormError, More } from '../components/FormKit';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { DateInput } from '../components/DateInput';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { showTime, toTimeValue } from '../utils/eventTime';
import { formatHijri, formatLongDate, formatNumber } from '../utils/hijri';
import {
  Moon,
  Plus,
  Minus,
  Trash2,
  Check,
  CheckCircle2,
  Compass,
  RotateCcw,
  ShieldCheck,
  Heart,
  Sunrise,
  Sunset,
  Calendar,
  ArrowRight,
  Star,
} from 'lucide-react';

const FAST_CATEGORIES = [
  {
    id: 'ramadan',
    labelKey: 'islamic.fastTypes.ramadan',
    shortKey: 'islamic.fastTypesShort.ramadan',
    icon: Moon,
    badgeVariant: 'emerald',
    defaultName: 'Ramadan (Farz)',
    desc: 'The month of fasting',
    colorClasses: {
      active: 'border-emerald-500/80 bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 ring-1 ring-emerald-500/40 ',
      iconBox: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 ',
      badge: 'bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 border-emerald-500/40 font-bold',
      pill: 'bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 border-emerald-500/35 font-bold',
    },
  },
  {
    id: 'sunnah_mon_thu',
    labelKey: 'islamic.fastTypes.sunnah_mon_thu',
    shortKey: 'islamic.fastTypesShort.sunnah_mon_thu',
    icon: Star,
    badgeVariant: 'amber',
    defaultName: 'Mon & Thu Sunnah',
    desc: 'Every Monday and Thursday',
    colorClasses: {
      active: 'border-amber-500/80 bg-amber-500/15 text-amber-950 dark:text-amber-300 ring-1 ring-amber-500/40 ',
      iconBox: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 ',
      badge: 'bg-amber-500/15 text-amber-950 dark:text-amber-300 border-amber-500/40 font-bold',
      pill: 'bg-amber-500/15 text-amber-950 dark:text-amber-300 border-amber-500/35 font-bold',
    },
  },
  {
    id: 'ayyam_al_beed',
    labelKey: 'islamic.fastTypes.ayyam_al_beed',
    shortKey: 'islamic.fastTypesShort.ayyam_al_beed',
    icon: Moon,
    badgeVariant: 'primary',
    defaultName: 'Ayyam al-Beed (13-15)',
    desc: 'The white days: 13th, 14th and 15th',
    colorClasses: {
      active: 'border-[#4B3FD1]/80 bg-[#4B3FD1]/15 text-[#2B2380] dark:text-[#C9C2FB] ring-1 ring-[#4B3FD1]/40 shadow-sm shadow-[#4B3FD1]/10',
      iconBox: 'bg-[#4B3FD1]/15 text-[#4B3FD1] dark:text-[#C9C2FB] border border-[#4B3FD1]/30',
      badge: 'bg-[#4B3FD1]/15 text-[#2B2380] dark:text-[#C9C2FB] border-[#4B3FD1]/40 font-bold',
      pill: 'bg-[#4B3FD1]/15 text-[#2B2380] dark:text-[#C9C2FB] border-[#4B3FD1]/35 font-bold',
    },
  },
  {
    id: 'shawwal',
    labelKey: 'islamic.fastTypes.shawwal',
    shortKey: 'islamic.fastTypesShort.shawwal',
    icon: Star,
    badgeVariant: 'emerald',
    defaultName: '6 Days of Shawwal',
    desc: 'Six fasts in the month after Ramadan',
    colorClasses: {
      active: 'border-sky-500/80 bg-sky-500/15 text-[#2B2380] dark:text-sky-300 ring-1 ring-sky-500/40 ',
      iconBox: 'bg-sky-500/15 text-[#4B3FD1] dark:text-sky-400 ',
      badge: 'bg-sky-500/15 text-[#2B2380] dark:text-sky-300 border-sky-500/40 font-bold',
      pill: 'bg-sky-500/15 text-[#2B2380] dark:text-sky-300 border-sky-500/35 font-bold',
    },
  },
  {
    id: 'ashura',
    labelKey: 'islamic.fastTypes.ashura',
    shortKey: 'islamic.fastTypesShort.ashura',
    icon: ShieldCheck,
    badgeVariant: 'purple',
    defaultName: "Ashura & Tasu'a",
    desc: '9th & 10th of Muharram',
    colorClasses: {
      active: 'border-purple-500/80 bg-purple-500/15 text-purple-950 dark:text-purple-300 ring-1 ring-purple-500/40 ',
      iconBox: 'bg-purple-500/15 text-purple-700 dark:text-purple-400 ',
      badge: 'bg-purple-500/15 text-purple-950 dark:text-purple-300 border-purple-500/40 font-bold',
      pill: 'bg-purple-500/15 text-purple-950 dark:text-purple-300 border-purple-500/35 font-bold',
    },
  },
  {
    id: 'arafah',
    labelKey: 'islamic.fastTypes.arafah',
    shortKey: 'islamic.fastTypesShort.arafah',
    icon: Compass,
    badgeVariant: 'rose',
    defaultName: 'Day of Arafah',
    desc: '9th of Dhul Hijjah',
    colorClasses: {
      active: 'border-rose-500/80 bg-rose-500/15 text-rose-950 dark:text-rose-300 ring-1 ring-rose-500/40 ',
      iconBox: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 ',
      badge: 'bg-rose-500/15 text-rose-950 dark:text-rose-300 border-rose-500/40 font-bold',
      pill: 'bg-rose-500/15 text-rose-950 dark:text-rose-300 border-rose-500/35 font-bold',
    },
  },
  {
    id: 'qada',
    labelKey: 'islamic.fastTypes.qada',
    shortKey: 'islamic.fastTypesShort.qada',
    icon: RotateCcw,
    badgeVariant: 'indigo',
    defaultName: 'Qada Make-up',
    desc: 'Make up missed Ramadan days',
    colorClasses: {
      active: 'border-[#2B2380]/80 bg-[#2B2380]/15 text-[#001E34] dark:text-[#8FDFFF] ring-1 ring-[#2B2380]/40 shadow-sm shadow-[#2B2380]/10',
      iconBox: 'bg-[#2B2380]/15 text-[#2B2380] dark:text-[#8FDFFF] border border-[#2B2380]/30',
      badge: 'bg-[#2B2380]/15 text-[#001E34] dark:text-[#8FDFFF] border-[#2B2380]/40 font-bold',
      pill: 'bg-[#2B2380]/15 text-[#001E34] dark:text-[#8FDFFF] border-[#2B2380]/35 font-bold',
    },
  },
  {
    id: 'nazr',
    labelKey: 'islamic.fastTypes.nazr',
    shortKey: 'islamic.fastTypesShort.nazr',
    icon: Heart,
    badgeVariant: 'warning',
    defaultName: 'Nazr (Vow)',
    desc: 'A fast you vowed to keep',
    colorClasses: {
      active: 'border-orange-500/80 bg-orange-500/15 text-orange-950 dark:text-orange-300 ring-1 ring-orange-500/40 ',
      iconBox: 'bg-orange-500/15 text-orange-700 dark:text-orange-400 ',
      badge: 'bg-orange-500/15 text-orange-950 dark:text-orange-300 border-orange-500/40 font-bold',
      pill: 'bg-orange-500/15 text-orange-950 dark:text-orange-300 border-orange-500/35 font-bold',
    },
  },
  {
    id: 'nafl',
    labelKey: 'islamic.fastTypes.nafl',
    shortKey: 'islamic.fastTypesShort.nafl',
    icon: Star,
    badgeVariant: 'neutral',
    defaultName: 'Nafl / Voluntary',
    desc: 'Any other voluntary fast',
    colorClasses: {
      active: 'border-teal-500/80 bg-teal-500/15 text-teal-950 dark:text-teal-300 ring-1 ring-teal-500/40 ',
      iconBox: 'bg-teal-500/15 text-teal-700 dark:text-teal-400 ',
      badge: 'bg-teal-500/15 text-teal-950 dark:text-teal-300 border-teal-500/40 font-bold',
      pill: 'bg-teal-500/15 text-teal-950 dark:text-teal-300 border-teal-500/35 font-bold',
    },
  },
];

const FAST_STATUSES = [
  {
    value: 'completed',
    labelKey: 'islamic.fastStatuses.completed',
    defaultLabel: 'Completed',
    icon: CheckCircle2,
  },
  {
    value: 'fasting',
    labelKey: 'islamic.fastStatuses.fasting',
    defaultLabel: 'Fasting now',
    icon: Moon,
  },
  {
    value: 'broken',
    labelKey: 'islamic.fastStatuses.broken',
    defaultLabel: 'Not completed',
    icon: Minus,
  },
];

export const IslamicFastingTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();


  const [fastLogs, setFastLogs] = useState([]);
  const [fastSummary, setFastSummary] = useState({
    totalCompleted: 0,
    ramadanCount: 0,
    sunnahCount: 0,
    qadaCount: 0,
    nazrCount: 0,
    breakdown: {},
  });
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isFastModalOpen, setIsFastModalOpen] = useState(false);
  const [editingFastId, setEditingFastId] = useState(null);
  const [fastDate, setFastDate] = useState(activeDate);
  const [fastType, setFastType] = useState('nafl');
  const [fastStatus, setFastStatus] = useState('completed');
  const [fastSuhoorTime, setFastSuhoorTime] = useState('');
  const [fastIftarTime, setFastIftarTime] = useState('');
  const [fastNotes, setFastNotes] = useState('');
  const [fastFilter, setFastFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(10);
  const [modalError, setModalError] = useState('');

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [fastsRes, fastSummaryRes] = await Promise.all([
        api.get('/islamic/fasts'),
        api.get('/islamic/fasts/summary'),
      ]);
      setFastLogs(fastsRes.data || []);
      setFastSummary(
        fastSummaryRes.data || {
          totalCompleted: 0,
          ramadanCount: 0,
          sunnahCount: 0,
          qadaCount: 0,
          nazrCount: 0,
          breakdown: {},
        }
      );
    } catch (err) {
      console.error('Failed to fetch Islamic fasting data', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);
  useSyncRefresh(() => fetchData(false));

  // Today's fast log
  const todayFast = fastLogs.find((f) => f.date === activeDate);

  const handleQuickTodayFast = async (status, type) => {
    const prevLogs = [...fastLogs];
    const chosenType = type || todayFast?.type || 'nafl';

    if (status === 'none') {
      setFastLogs((prev) => prev.filter((f) => f.date !== activeDate));
    } else {
      const existing = fastLogs.find((f) => f.date === activeDate);
      if (existing) {
        setFastLogs((prev) =>
          prev.map((f) =>
            f.date === activeDate ? { ...f, status, type: chosenType } : f
          )
        );
      } else {
        setFastLogs((prev) => [
          {
            _id: 'temp-' + Date.now(),
            date: activeDate,
            type: chosenType,
            status,
            notes: '',
          },
          ...prev,
        ]);
      }
    }

    if (!user) {
      notifyStreakUpdate();
      notifyGuestAction();
      return;
    }

    try {
      await api.post('/islamic/fasts', {
        date: activeDate,
        status,
        type: chosenType,
      });
      notifyStreakUpdate();
      showSuccessToast(t(status === 'completed' ? 'toast.fastDone' : 'toast.fastUpdated'));
      fetchData(false);
    } catch (err) {
      console.error('Failed to quick-toggle fast status', err);
      notifyError(err, 'Failed to update fasting status');
      setFastLogs(prevLogs);
    }
  };

  const handleOpenCreateFastModal = (defaultType = 'nafl') => {
    setEditingFastId(null);
    setFastDate(activeDate);
    setFastType(defaultType);
    setFastStatus('completed');
    setFastSuhoorTime('');
    setFastIftarTime('');
    setFastNotes('');
    setModalError('');
    setIsFastModalOpen(true);
  };

  const handleEditFast = (fast) => {
    setEditingFastId(fast._id);
    setFastDate(fast.date || activeDate);
    setFastType(fast.type || 'nafl');
    setFastStatus(fast.status || 'completed');
    setFastSuhoorTime(toTimeValue(fast.suhoorTime));
    setFastIftarTime(toTimeValue(fast.iftarTime));
    setFastNotes(fast.notes || '');
    setModalError('');
    setIsFastModalOpen(true);
  };

  const handleSaveFast = async () => {
    const payload = {
      date: fastDate,
      type: fastType,
      status: fastStatus,
      suhoorTime: fastSuhoorTime,
      iftarTime: fastIftarTime,
      notes: fastNotes.trim(),
    };

    if (!user) {
      const mockFast = {
        _id: editingFastId || `guest-fast-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      setFastLogs((prev) => {
        const filtered = prev.filter(
          (f) => f.date !== fastDate && f._id !== (editingFastId || mockFast._id)
        );
        return [mockFast, ...filtered];
      });
      setIsFastModalOpen(false);
      notifyGuestAction();
      return;
    }

    setModalError('');
    try {
      const res = await api.post('/islamic/fasts', payload);

      if (res.data) {
        setFastLogs((prev) => {
          const filtered = prev.filter(
            (f) => f.date !== fastDate && f._id !== (editingFastId || res.data._id)
          );
          return [res.data, ...filtered];
        });
      }

      if (editingFastId) {
        notifyUpdated('Fast');
      } else {
        notifyCreated('Fast');
      }

      setIsFastModalOpen(false);
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to save Islamic fast', err);
      const errMsg = err.response?.data?.message || err.message || 'Failed to save fast. Please try again.';
      setModalError(errMsg);
    }
  };

  const handleDeleteFast = async (fastId) => {
    const confirmed = await confirmDelete('fast', formatDisplayDate(fastLogs.find((f) => f._id === fastId)?.date));
    if (!confirmed) return;

    setFastLogs((prev) => prev.filter((f) => f._id !== fastId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/islamic/fasts/${fastId}`);
      notifyDeleted('Fast');
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete Islamic fast', err);
      notifyError(err, 'Failed to delete fast');
      fetchData(false);
    }
  };


  // Filtered fast list
  const filteredFasts = useMemo(() => {
    return fastLogs.filter((f) => {
      if (fastFilter === 'all') return true;
      if (fastFilter === 'sunnah') {
        return ['sunnah_mon_thu', 'ayyam_al_beed', 'shawwal', 'ashura', 'arafah', 'nafl'].includes(
          f.type
        );
      }
      return f.type === fastFilter;
    });
  }, [fastLogs, fastFilter]);

  // Counts for filters
  const filterCounts = useMemo(() => {
    return {
      all: fastLogs.length,
      ramadan: fastLogs.filter((f) => f.type === 'ramadan').length,
      sunnah: fastLogs.filter((f) =>
        ['sunnah_mon_thu', 'ayyam_al_beed', 'shawwal', 'ashura', 'arafah', 'nafl'].includes(f.type)
      ).length,
      ayyam_al_beed: fastLogs.filter((f) => f.type === 'ayyam_al_beed').length,
      qada: fastLogs.filter((f) => f.type === 'qada').length,
    };
  }, [fastLogs]);

  const totalKept =
    fastSummary.totalCompleted || fastLogs.filter((f) => f.status === 'completed').length;

  const todayStatus = todayFast?.status;
  const todayCategory = FAST_CATEGORIES.find((c) => c.id === todayFast?.type);

  if (loading) {
    return <LoadingScreen fullScreen={false} />;
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in pb-8">
      <BentoHeader
        title={t('deen.fastTitle', 'Fasting')}
        subtitle={[formatLongDate(activeDate, language), formatHijri(activeDate, language)].filter(Boolean).join(' · ')}
        actions={
          <button type="button" onClick={() => handleOpenCreateFastModal('nafl')} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('islamic.logFast', 'Log Fast')}
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today */}
        <Tile tone="teal" title={t('deen.fastToday', 'Today')} className="col-span-2 lg:row-span-2">
          <div className="flex items-center gap-3">
            <span
              className={`w-14 h-14 rounded-[22px] flex items-center justify-center shrink-0 ${
                todayStatus === 'completed' ? 'bg-[#0F7A6B] text-white' : todayStatus === 'fasting' ? 'bg-[#F0A85A] text-[#3A1E05]' : 'bg-surface text-[#0F7A6B]'
              }`}
              aria-hidden="true"
            >
              {todayStatus === 'completed' ? <CheckCircle2 className="w-7 h-7" /> : <Moon className="w-7 h-7" />}
            </span>
            <p className="font-heading text-2xl sm:text-[1.75rem] font-extrabold leading-tight tracking-tight">
              {todayStatus === 'completed'
                ? t('deen.fastDone', 'Fast completed')
                : todayStatus === 'fasting'
                ? t('deen.fasting', 'Fasting today')
                : todayStatus === 'broken'
                ? t('islamic.fastStatuses.broken', 'Not completed')
                : t('deen.notFasting', 'Not fasting today')}
            </p>
          </div>
          {todayFast ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="px-3 py-1 rounded-full bg-surface text-primary font-semibold">
                {t(todayCategory?.labelKey, todayCategory?.defaultName || todayFast.type)}
              </span>
              {todayFast.suhoorTime && (
                <span className="inline-flex items-center gap-1.5">
                  <Sunrise className="w-4 h-4" aria-hidden="true" /> {t('today.suhoor', 'Suhoor')} {showTime(todayFast.suhoorTime, language)}
                </span>
              )}
              {todayFast.iftarTime && (
                <span className="inline-flex items-center gap-1.5">
                  <Sunset className="w-4 h-4" aria-hidden="true" /> {t('today.iftar', 'Iftar')} {showTime(todayFast.iftarTime, language)}
                </span>
              )}
              {todayFast.notes && <span className="italic opacity-80">“{todayFast.notes}”</span>}
            </div>
          ) : (
            <Meta>{t('deen.fastPrompt', 'Fasting today? Record it with one tap.')}</Meta>
          )}
          <div className="flex flex-wrap gap-2 mt-auto">
            <button
              type="button"
              onClick={() => handleQuickTodayFast('fasting')}
              aria-pressed={todayStatus === 'fasting'}
              className={`${pill.base} ${todayStatus === 'fasting' ? 'bg-[#F0A85A] text-[#3A1E05]' : pill.surface}`}
            >
              <Moon className="w-4 h-4" aria-hidden="true" />
              {t('deen.fasting', 'Fasting today')}
            </button>
            <button
              type="button"
              onClick={() => handleQuickTodayFast('completed')}
              aria-pressed={todayStatus === 'completed'}
              className={`${pill.base} ${todayStatus === 'completed' ? pill.teal : pill.surface}`}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              {t('deen.fastDone', 'Fast completed')}
            </button>
            {todayFast && (
              <button
                type="button"
                onClick={() => handleQuickTodayFast('none')}
                className={`${pill.base} ${pill.surface} w-11 px-0 text-[#B4321A]`}
                aria-label={t('deen.clearFast', 'Clear today’s fast')}
                title={t('deen.clearFast', 'Clear today’s fast')}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </Tile>

        {/* Totals */}
        <Tile tone="coral" title={t('deen.fastsKeptTitle', 'Fasts kept')}>
          <Big>{num(totalKept)}</Big>
          <Meta>{t('deen.allTime', 'All time')}</Meta>
        </Tile>
        <Tile title={t('islamic.ramadanFasts', 'Ramadan Fasts')}>
          <Big>{num(fastSummary.ramadanCount)}</Big>
          <Meta className="text-muted">{t('deen.fard', 'Obligatory')}</Meta>
        </Tile>
        <Tile tone="indigo" title={t('islamic.sunnahNaflFasts', 'Sunnah & Nafl Fasts')}>
          <Big>{num(fastSummary.sunnahCount)}</Big>
          <Meta>{t('deen.sunnahHint', 'Mon/Thu, white days and more')}</Meta>
        </Tile>
        <Tile title={t('islamic.qadaFasts', 'Qada Fasts')}>
          <Big>{num(fastSummary.qadaCount)}</Big>
          <Meta className="text-muted">{t('deen.qadaFastHint', 'Missed fasts made up')}</Meta>
        </Tile>
      </div>

      {/* Sunnah & Prescribed Fasting Types Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-accent" />
              <h3 className="text-xl font-bold text-primary">
                {t('islamic.sunnahGuideTitle', 'Kinds of fasts')}
              </h3>
            </div>
            <p className="text-xs text-secondary mt-0.5">
              Tap one to log it
            </p>
          </div>
        </div>

        {/* Fast types */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {FAST_CATEGORIES.map((cat) => {
            const count =
              fastSummary.breakdown?.[cat.id] ||
              fastLogs.filter((f) => f.type === cat.id && f.status === 'completed').length;
            const IconComponent = cat.icon;
            const theme = cat.colorClasses;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleOpenCreateFastModal(cat.id)}
                className={`relative overflow-hidden max-lg:odd:last:col-span-2 p-4 rounded-[22px] bg-surface card-shadow text-start flex flex-col justify-between space-y-2.5 group cursor-pointer transition-all duration-200 hover:bg-[var(--color-surface-hover)]`}
              >

                <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-200 ${theme.iconBox}`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-extrabold border transition-all ${theme.badge}`}
                  >
                    {count} {count === 1 ? 'done' : 'done'}
                  </span>
                </div>

                <div className="relative z-10 space-y-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-primary block group-hover:text-accent transition-colors">
                      {t(cat.shortKey, cat.defaultName)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-muted opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200" />
                  </div>
                  <span className="text-[13px] text-secondary line-clamp-2">
                    {cat.desc}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>


      {/* Fasting History & Logs Section */}
      <Card
        hover
        title={t('islamic.fastHistory', 'Fasting History & Logs')}
        subtitle={t('islamic.fastHistorySubtitle', 'Newest first')}
        icon={Calendar}
      >
        {fastLogs.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted mb-4">{t('islamic.noFastsDesc')}</p>
            <Button variant="primary" size="sm" icon={Plus} onClick={() => handleOpenCreateFastModal('nafl')}>
              {t('islamic.logFirstFast', 'Log a fast')}
            </Button>
          </div>
        ) : (
          <>
            <Choices
              as="strip"
              className="mb-3"
              value={fastFilter}
              onChange={(next) => {
                setFastFilter(next);
                setVisibleCount(10);
              }}
              options={[
                { value: 'all', label: t('common.all') },
                { value: 'ramadan', label: t('islamic.fastTypesShort.ramadan') },
                { value: 'sunnah', label: t('logs.sunnah') },
                { value: 'ayyam_al_beed', label: t('islamic.fastTypesShort.ayyam_al_beed') },
                { value: 'qada', label: t('islamic.fastTypesShort.qada') },
              ].filter(({ value }) => value === 'all' || value === fastFilter || filterCounts[value] > 0)}
            />
            {filteredFasts.length === 0 ? (
              <p className="text-sm text-muted py-6 text-center">{t('logs.noFastsOfKind')}</p>
            ) : (
              <LogList inCard>
                {filteredFasts.slice(0, visibleCount).map((fast) => {
                  const cat = FAST_CATEGORIES.find((c) => c.id === fast.type) || FAST_CATEGORIES[0];
                  const status = FAST_STATUSES.find((s) => s.value === fast.status) || FAST_STATUSES[0];
                  return (
                    <LogRow
                      key={fast._id}
                      icon={cat.icon}
                      tone={fast.status === 'completed' ? 'teal' : fast.status === 'fasting' ? 'indigo' : 'coral'}
                      title={t(cat.shortKey, cat.defaultName)}
                      meta={[
                        formatDisplayDate(fast.date),
                        fast.suhoorTime && t('logs.suhoor').replace('{t}', showTime(fast.suhoorTime, language)),
                        fast.iftarTime && t('logs.iftar').replace('{t}', showTime(fast.iftarTime, language)),
                      ]}
                      value={<span className="text-[13px]">{t(status.labelKey, status.defaultLabel)}</span>}
                      valueTone={fast.status === 'completed' ? 'teal' : fast.status === 'fasting' ? 'indigo' : 'coral'}
                      note={fast.notes}
                      onEdit={() => handleEditFast(fast)}
                      onDelete={() => handleDeleteFast(fast._id)}
                    />
                  );
                })}
              </LogList>
            )}
            <ShowMore total={filteredFasts.length} visible={visibleCount} onMore={() => setVisibleCount((n) => n + 10)} />
          </>
        )}
      </Card>

      {/* ========================================================================= */}
      {/* MODALS SECTION                                                           */}
      {/* ========================================================================= */}

      {/* Log / Edit Islamic Fast Modal */}
      <Modal
        isOpen={isFastModalOpen}
        onClose={() => setIsFastModalOpen(false)}
        title={editingFastId ? t('islamic.editFast') : t('islamic.logFast')}
        icon={Moon}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleSaveFast}>
          <Choices
            label={t('islamic.fastStatus')}
            as="segment"
            value={fastStatus}
            onChange={setFastStatus}
            options={FAST_STATUSES.map((st) => ({ value: st.value, label: t(st.labelKey, st.defaultLabel) }))}
          />

          <DateInput label={t('common.date', 'Date')} value={fastDate} onChange={setFastDate} required />

          <Choices
            label={t('islamic.fastCategory')}
            value={fastType}
            onChange={setFastType}
            options={FAST_CATEGORIES.map((cat) => ({ value: cat.id, label: t(cat.shortKey, cat.defaultName) }))}
          />

          <More open={Boolean(fastSuhoorTime || fastIftarTime || fastNotes)}>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('islamic.suhoorTimeLabel')} optional>
                <input type="time" value={fastSuhoorTime} onChange={(e) => setFastSuhoorTime(e.target.value)} className="input-base" />
              </Field>
              <Field label={t('islamic.iftarTimeLabel')} optional>
                <input type="time" value={fastIftarTime} onChange={(e) => setFastIftarTime(e.target.value)} className="input-base" />
              </Field>
            </div>
            <Field label={t('common.notes')} optional>
              <textarea rows={2} placeholder={t('islamic.notesPlaceholder')} value={fastNotes} onChange={(e) => setFastNotes(e.target.value)} className="textarea-base" />
            </Field>
          </More>

          <FormError>{modalError}</FormError>
          <ModalFooter submitLabel={editingFastId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default IslamicFastingTracker;
