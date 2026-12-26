import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More, NumberField, Summary } from '../components/FormKit';
import { LoadingScreen } from '../components/LoadingScreen';
import {
  Compass,
  Plus,
  Minus,
  CheckCircle2,
  Calendar,
  Edit2,
  Trash2,
  Clock,
  ShieldCheck,
  Calculator,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Star,
} from 'lucide-react';
import api from '../utils/api';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { toggle } from '../config/moods';
import { DateInput } from '../components/DateInput';
import { getFormattedDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { notePrayer } from '../utils/prayerLog';
import { prayerName } from '../utils/prayerTimes';
import { formatHijri, formatLongDate, formatNumber } from '../utils/hijri';

const ALL_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Witr'];
const DAILY_5_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// 'Asr' in the reader's language. Witr has no time of its own.
const nameOf = (prayer, t) => (prayer === 'Witr' ? t('form.witr') : prayerName(prayer.toLowerCase(), t));

const PERIODS = { m3: 3, m6: 6, y1: 12, y2: 24, y3: 36, y5: 60, y10: 120 };

const SALAH_STATUSES = [
  { label: 'On Time', value: 'onTime', variant: 'success' },
  { label: "Jama'ah", value: 'jamaah', variant: 'primary' },
  { label: 'Late', value: 'late', variant: 'warning' },
  { label: 'Missed', value: 'missed', variant: 'danger' },
  { label: 'Qada', value: 'qada', variant: 'purple' },
];

// Colour of the chosen status chip on the dark salah tile.
const STATUS_SELECTED = {
  onTime: 'bg-[#3DBFA8] text-[#06261F]',
  jamaah: 'bg-[#3DBFA8] text-[#06261F]',
  late: 'bg-[#F0A85A] text-[#3A1E05]',
  qada: 'bg-[#F0A85A] text-[#3A1E05]',
  missed: 'bg-[#F2876F] text-[#3A0F05]',
};

const PRAYER_META = {
  Fajr: { icon: Sunrise, subtitle: 'Dawn prayer' },
  Dhuhr: { icon: Sun, subtitle: 'Noon prayer' },
  Asr: { icon: Clock, subtitle: 'Afternoon prayer' },
  Maghrib: { icon: Sunset, subtitle: 'Sunset prayer' },
  Isha: { icon: Moon, subtitle: 'Night prayer' },
  Witr: { icon: Star, subtitle: 'Wajib prayer' },
};

export const QadaMatrix = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();

  const [salahLogs, setSalahLogs] = useState([]);
  const [qadaData, setQadaData] = useState([]);
  const [vows, setVows] = useState([]);
  const [loading, setLoading] = useState(true);

  // Batch edit modal
  const [editPrayer, setEditPrayer] = useState(null);
  const [totalOwedInput, setTotalOwedInput] = useState('');
  const [totalCompletedInput, setTotalCompletedInput] = useState('');
  const [qadaStartDate, setQadaStartDate] = useState('');
  const [qadaEndDate, setQadaEndDate] = useState('');
  const [applyToAllPrayers, setApplyToAllPrayers] = useState(false);

  // Dedicated Lifetime Qada Calculator modal
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [calcStartDate, setCalcStartDate] = useState('');
  const [calcEndDate, setCalcEndDate] = useState('');
  const [calcExcusedDays, setCalcExcusedDays] = useState('');
  const [calcSelectedPrayers, setCalcSelectedPrayers] = useState(ALL_PRAYERS);

  // New/Edit Vow modal
  const [isVowModalOpen, setIsVowModalOpen] = useState(false);
  const [editingVowId, setEditingVowId] = useState(null);
  const [vowDescription, setVowDescription] = useState('');
  const [vowTargetDate, setVowTargetDate] = useState('');
  const [vowRelatedSalah, setVowRelatedSalah] = useState('All');
  const [vowNotes, setVowNotes] = useState('');

  const fetchQadaData = useCallback(async () => {
    try {
      const [salahRes, qadaRes, vowsRes] = await Promise.all([
        api.get(`/islamic/salah?date=${activeDate}`),
        api.get('/islamic/qada'),
        api.get('/islamic/vows'),
      ]);
      setSalahLogs(salahRes.data || []);
      setQadaData(qadaRes.data || []);
      setVows(vowsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch Qada and Salah data', err);
    } finally {
      setLoading(false);
    }
  }, [activeDate]);

  useEffect(() => {
    fetchQadaData();
  }, [fetchQadaData]);

  const handleUpdateSalah = async (prayerName, status) => {
    notePrayer(activeDate, prayerName, status);
    setSalahLogs((prev) => {
      const exists = prev.some((l) => (l.prayerName || l.salah) === prayerName);
      if (exists) {
        return prev.map((l) =>
          (l.prayerName || l.salah) === prayerName ? { ...l, status } : l
        );
      }
      return [...prev, { prayerName, salah: prayerName, status, date: activeDate }];
    });

    if (!user) {
      notifyStreakUpdate();
      notifyGuestAction(`${prayerName} prayer`, `marked as ${status}`);
      return;
    }

    try {
      await api.post('/islamic/salah', {
        date: activeDate,
        prayerName,
        salah: prayerName,
        status,
      });
      notifyStreakUpdate();
    } catch (err) {
      console.error('Failed to update salah log', err);
      fetchQadaData();
    }
  };

  const handleStep = async (prayerName, increment) => {
    // Optimistic UI update
    setQadaData((prev) =>
      prev.map((item) => {
        if (item.prayerName === prayerName) {
          const nextCompleted = Math.max(0, (item.totalCompleted || 0) + increment);
          return { ...item, totalCompleted: nextCompleted };
        }
        return item;
      })
    );

    if (!user) {
      notifyGuestAction(`${prayerName} Qada`, increment > 0 ? '+1 completed' : 'progress adjusted');
      return;
    }

    try {
      await api.post('/islamic/qada', {
        prayerName,
        incrementCompleted: increment,
      });
      if (increment > 0) {
        showSuccessToast(`+1 ${prayerName} Qada completed! Al-Hamdulillah`, 'Qada Progress');
      }
    } catch (err) {
      console.error('Failed to update Qada step', err);
      fetchQadaData(); // Revert on failure
    }
  };


  const calculateDays = (startStr, endStr) => {
    if (!startStr || !endStr) return 0;
    const start = new Date(startStr);
    const end = new Date(endStr);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    const diffTime = utcEnd - utcStart;
    if (diffTime < 0) return 0;
    return Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
  };

  // The dates of the last `months` months.
  const lastMonths = (months) => {
    const now = new Date();
    return [getFormattedDate(new Date(now.getFullYear(), now.getMonth() - months, now.getDate())), getFormattedDate(now)];
  };
  const periodOptions = Object.keys(PERIODS).map((p) => ({ value: p, label: t(`form.period.${p}`) }));
  const periodOf = (start, end) => Object.keys(PERIODS).find((p) => String(lastMonths(PERIODS[p])) === String([start, end]));

  // Days missed are prayers missed: one of each prayer a day.
  const setEditRange = (start, end) => {
    setQadaStartDate(start);
    setQadaEndDate(end);
    const days = calculateDays(start, end);
    if (days > 0) setTotalOwedInput(days);
  };

  const setCalcRange = (start, end) => {
    setCalcStartDate(start);
    setCalcEndDate(end);
  };

  const handleOpenEdit = (record) => {
    setEditPrayer(record.prayerName);
    setTotalOwedInput(record.totalOwed ?? '');
    setTotalCompletedInput(record.totalCompleted ?? '');
    setQadaStartDate('');
    setQadaEndDate('');
    setApplyToAllPrayers(false);
  };

  const handleSaveEdit = async () => {
    if (!user) {
      setQadaData((prev) =>
        prev.map((item) => {
          if (applyToAllPrayers || item.prayerName === editPrayer) {
            return {
              ...item,
              totalOwed: Number(totalOwedInput),
              totalCompleted: item.prayerName === editPrayer ? Number(totalCompletedInput) : item.totalCompleted,
            };
          }
          return item;
        })
      );
      setEditPrayer(null);
      notifyGuestAction('Qada total', 'updated');
      return;
    }

    try {
      if (applyToAllPrayers) {
        await api.post('/islamic/qada', {
          prayerName: 'All',
          totalOwed: Number(totalOwedInput),
        });
        await api.post('/islamic/qada', {
          prayerName: editPrayer,
          setCompleted: Number(totalCompletedInput),
        });
      } else {
        await api.post('/islamic/qada', {
          prayerName: editPrayer,
          totalOwed: Number(totalOwedInput),
          setCompleted: Number(totalCompletedInput),
        });
      }
      setEditPrayer(null);
      notifyUpdated('Qada total');
      fetchQadaData();
    } catch (err) {
      console.error('Failed to save Qada total', err);
      notifyError(err, 'Failed to save Qada total');
    }
  };

  const handleApplyCalculator = async () => {
    const rawDays = calculateDays(calcStartDate, calcEndDate);
    const netDays = Math.max(0, rawDays - Number(calcExcusedDays || 0));
    if (netDays <= 0 || calcSelectedPrayers.length === 0) return;

    if (!user) {
      setQadaData((prev) =>
        prev.map((item) => {
          if (calcSelectedPrayers.includes(item.prayerName)) {
            return { ...item, totalOwed: netDays };
          }
          return item;
        })
      );
      setIsCalculatorOpen(false);
      notifyGuestAction('Lifetime Qada calculator', 'applied');
      return;
    }

    try {
      await api.post('/islamic/qada', {
        prayers: calcSelectedPrayers,
        totalOwed: netDays,
      });
      setIsCalculatorOpen(false);
      notifyUpdated('Qada total');
      fetchQadaData();
    } catch (err) {
      console.error('Failed to apply Qada calculator', err);
      notifyError(err, 'Failed to apply Qada calculator');
    }
  };

  const openCreateVow = () => {
    setEditingVowId(null);
    setVowDescription('');
    setVowTargetDate('');
    setVowRelatedSalah('All');
    setVowNotes('');
    setIsVowModalOpen(true);
  };

  const handleEditVow = (vow) => {
    setEditingVowId(vow._id);
    setVowDescription(vow.title || vow.description || '');
    setVowTargetDate(vow.targetDate || '');
    setVowRelatedSalah(vow.relatedSalah || 'All');
    setVowNotes(vow.notes || '');
    setIsVowModalOpen(true);
  };

  const handleSaveVow = async () => {
    if (!vowDescription.trim()) return;

    const payload = {
      title: vowDescription.trim(),
      description: vowDescription.trim(),
      targetDate: vowTargetDate,
      relatedSalah: vowRelatedSalah,
      notes: vowNotes,
    };

    if (!user) {
      const mockVow = {
        _id: editingVowId || `guest-vow-${Date.now()}`,
        ...payload,
        status: 'Active',
        createdAt: new Date().toISOString(),
      };
      if (editingVowId) {
        setVows((prev) => prev.map((v) => (v._id === editingVowId ? mockVow : v)));
        notifyGuestAction('Vow', 'updated');
      } else {
        setVows((prev) => [mockVow, ...prev]);
        notifyGuestAction('Vow', 'created');
      }
      setVowDescription('');
      setVowTargetDate('');
      setVowNotes('');
      setEditingVowId(null);
      setIsVowModalOpen(false);
      return;
    }

    try {
      if (editingVowId) {
        const res = await api.put(`/islamic/vows/${editingVowId}`, payload);
        if (res.data) {
          setVows((prev) => prev.map((v) => (v._id === editingVowId ? res.data : v)));
        }
        notifyUpdated('Vow');
      } else {
        const res = await api.post('/islamic/vows', payload);
        if (res.data) {
          setVows((prev) => [res.data, ...prev]);
        }
        notifyCreated('Vow');
      }
      setVowDescription('');
      setVowTargetDate('');
      setVowNotes('');
      setEditingVowId(null);
      setIsVowModalOpen(false);
      fetchQadaData();
    } catch (err) {
      console.error('Failed to save spiritual vow', err);
      notifyError(err, 'Failed to save vow');
    }
  };

  const handleToggleVow = async (vowId, currentStatus) => {
    const isCompleted = currentStatus === 'Active';
    // Optimistic update
    setVows((prev) =>
      prev.map((v) => (v._id === vowId ? { ...v, status: isCompleted ? 'Completed' : 'Active' } : v))
    );

    if (!user) {
      notifyGuestAction('Vow', isCompleted ? 'fulfilled' : 'marked active');
      return;
    }

    try {
      await api.put(`/islamic/vows/${vowId}`, { isCompleted });
      showSuccessToast(
        isCompleted ? 'Vow fulfilled. Alhamdulillah' : 'Vow marked active',
        'Vow Status'
      );
    } catch (err) {
      console.error('Failed to toggle vow', err);
      notifyError(err, 'Failed to toggle vow');
      fetchQadaData();
    }
  };

  const handleDeleteVow = async (vowId) => {
    const vow = vows.find((v) => v._id === vowId);
    const confirmed = await confirmDelete('vow', vow?.title || vow?.description);
    if (!confirmed) return;

    setVows((prev) => prev.filter((v) => v._id !== vowId));

    if (!user) {
      notifyGuestAction('Vow', 'deleted');
      return;
    }

    try {
      await api.delete(`/islamic/vows/${vowId}`);
      notifyDeleted('Vow');
    } catch (err) {
      console.error('Failed to delete vow', err);
      notifyError(err, 'Failed to delete vow');
      fetchQadaData();
    }
  };


  // Aggregated stats
  const totalOwedAll = qadaData.reduce((sum, item) => sum + (item.totalOwed || 0), 0);
  const totalCompletedAll = qadaData.reduce((sum, item) => sum + (item.totalCompleted || 0), 0);
  const totalRemainingAll = Math.max(0, totalOwedAll - totalCompletedAll);
  const overallProgressPercent = totalOwedAll > 0 ? Math.round((totalCompletedAll / totalOwedAll) * 100) : 100;

  const prayedToday = salahLogs.filter((l) => l.status && l.status !== 'missed' && l.status !== 'unlogged').length;

  const calcDays = calculateDays(calcStartDate, calcEndDate);
  const calcMissed = Math.max(0, calcDays - Number(calcExcusedDays || 0));

  if (loading) {
    return <LoadingScreen fullScreen={false} />;
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <BentoHeader
        title={t('deen.qadaTitle', 'Salah & Qada')}
        subtitle={[formatLongDate(activeDate, language), formatHijri(activeDate, language)].filter(Boolean).join(' · ')}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setCalcStartDate('');
                setCalcEndDate('');
                setCalcExcusedDays(0);
                setCalcSelectedPrayers(ALL_PRAYERS);
                setIsCalculatorOpen(true);
              }}
              className={`${pill.base} ${pill.surface} rounded-full`}
            >
              <Calculator className="w-4 h-4" aria-hidden="true" />
              {t('deen.calculator', 'Qada calculator')}
            </button>
            <button
              type="button"
              onClick={openCreateVow}
              className={`${pill.base} ${pill.primary} rounded-full`}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('deen.newVow', 'New vow')}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Today's five prayers: pick a status for each */}
        <Tile tone="ink" title={t('deen.todaySalah', 'Today’s salah')} className="col-span-2 lg:col-span-4">
          <div className="flex items-end gap-3">
            <Big className="text-[3rem]">{num(prayedToday)} / {num(5)}</Big>
            <Meta className="pb-1">{t('deen.prayedToday', 'prayed today')}</Meta>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {DAILY_5_PRAYERS.map((prayerName) => {
              const currentStatus = salahLogs.find((l) => (l.prayerName || l.salah) === prayerName)?.status || 'unlogged';
              const Icon = PRAYER_META[prayerName].icon;
              return (
                <div key={prayerName} className="rounded-[20px] bg-white/[.07] p-3 sm:p-3.5 flex flex-col gap-3" role="group" aria-label={t(`dashboard.salah${prayerName}`, prayerName)}>
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 opacity-80" aria-hidden="true" />
                    <span className="font-bold text-base">{t(`dashboard.salah${prayerName}`, prayerName)}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
                    {SALAH_STATUSES.map((st) => {
                      const isSelected = currentStatus === st.value;
                      return (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() => handleUpdateSalah(prayerName, st.value)}
                          aria-pressed={isSelected}
                          className={`h-10 sm:h-9 px-0 sm:px-3 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            isSelected ? STATUS_SELECTED[st.value] : 'bg-white/10 text-[var(--tile-ink-muted)] hover:bg-white/20 hover:text-white'
                          }`}
                        >
                          {t(`today.status.${st.value}`, st.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Tile>

        {/* Lifetime qada */}
        <Tile tone="coral" title={t('deen.qadaLeftTitle', 'Left to make up')} className="col-span-2">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <Big className="text-[3rem]">{num(totalRemainingAll)}</Big>
            <Meta className="pb-1">{t('deen.qadaPrayers', 'prayers')}</Meta>
          </div>
          <Bar
            value={totalOwedAll > 0 ? totalCompletedAll / totalOwedAll : 0}
            color="#D4562A"
            height={12}
            label={t('deen.qadaProgress', 'Qada progress')}
          />
          <Meta>
            {totalOwedAll > 0
              ? t('deen.qadaPercent', '{p}% cleared').replace('{p}', num(overallProgressPercent))
              : t('deen.qadaNone', 'No missed prayers recorded')}
          </Meta>
        </Tile>
        <Tile title={t('deen.owed', 'Owed in all')}>
          <Big>{num(totalOwedAll)}</Big>
          <Meta className="text-muted">{t('deen.owedHint', 'Missed prayers you have recorded')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('deen.madeUp', 'Made up')}>
          <Big>{num(totalCompletedAll)}</Big>
          <Meta>{t('deen.madeUpHint', 'Qada prayers prayed so far')}</Meta>
        </Tile>
      </div>

      {/* Missed prayers Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-primary tracking-tight">
                  Missed prayers
                </h2>
                
              </div>
              <p className="text-xs text-secondary">
                What you owe for each prayer, and what you have made up
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCalculatorOpen(true)}
            className="self-start sm:self-auto gap-1.5 text-xs font-semibold"
          >
            <Calculator className="w-3.5 h-3.5" />
            Qada calculator
          </Button>
        </div>

        {/* 6 Responsive Prayer Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
          {ALL_PRAYERS.map((prayer) => {
            const record = qadaData.find((q) => q.prayerName === prayer) || {
              prayerName: prayer,
              totalOwed: 0,
              totalCompleted: 0,
            };
            const remaining = Math.max(0, record.totalOwed - record.totalCompleted);
            const percent =
              record.totalOwed > 0
                ? Math.min(100, Math.round((record.totalCompleted / record.totalOwed) * 100))
                : 100;
            const isCompleted = record.totalOwed > 0 && remaining === 0;

            const prayerCfg = PRAYER_META[prayer] || { icon: Clock, subtitle: 'Salah' };
            const PrayerIcon = prayerCfg.icon;

            return (
              <Card
                key={prayer}
                hover
                title={prayer}
                subtitle={prayerCfg.subtitle}
                icon={PrayerIcon}
                badge={
                  <div className="flex items-center gap-1.5">
                    {prayer === 'Witr' && (
                      <Badge variant="purple" size="xs">Wajib</Badge>
                    )}
                    <Badge
                      variant={
                        record.totalOwed === 0
                          ? 'neutral'
                          : isCompleted
                          ? 'success'
                          : percent > 50
                          ? 'info'
                          : 'warning'
                      }
                      size="xs"
                    >
                      {record.totalOwed === 0 ? 'None owed' : isCompleted ? 'Completed' : `${percent}% done`}
                    </Badge>
                  </div>
                }
                className="overflow-hidden"
              >
                {/* 3 Metric Badges: Owed, Made Up, Remaining */}
                <div className="grid grid-cols-3 gap-1.5 my-0.5 text-center">
                  <div className="bg-subtle rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-secondary truncate">
                      Owed
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-primary mt-0.5 truncate">
                      {record.totalOwed.toLocaleString()}
                    </span>
                  </div>

                  <div className="bg-emerald-500/15 rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-300 truncate">
                      Made Up
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-300 mt-0.5 truncate">
                      {record.totalCompleted.toLocaleString()}
                    </span>
                  </div>

                  <div className="bg-rose-500/15 rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-rose-950 dark:text-rose-300 truncate">
                      Remaining
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-rose-950 dark:text-rose-300 mt-0.5 truncate">
                      {remaining.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                {record.totalOwed > 0 && (
                <div className="mt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-xs font-semibold text-secondary">Progress</span>
                    <span className="text-xs font-bold text-primary">{percent}%</span>
                  </div>
                  <div className="h-1.5 bg-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--color-success)] rounded-full transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
                )}

                {/* Log a made-up prayer, step back, or edit the totals */}
                <div className="mt-2.5 pt-2 border-t border-subtle flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStep(prayer, -1)}
                      disabled={record.totalCompleted <= 0}
                      className="icon-btn bg-subtle disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Remove one made-up prayer"
                      aria-label="Remove one made-up prayer"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep(prayer, 1)}
                      className="h-9 px-4 rounded-full bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 hover:bg-emerald-500/25 transition-all text-xs font-extrabold flex items-center gap-1 cursor-pointer active:scale-95"
                      title={`Add 1 completed ${prayer}`}
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>Made one up</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(record)}
                    className="icon-btn"
                    title={`Edit ${prayer} totals or dates`}
                    aria-label={`Edit ${prayer} totals or dates`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Spiritual Vows & Niyyah Tracker */}
      <Card
        hover
        title="Vows (Nazr)"
        subtitle="Promises you have made"
        icon={ShieldCheck}
        badge={<Badge variant="purple" size="xs">Vows</Badge>}
        action={
          <Button variant="ghost" size="xs" onClick={openCreateVow}>
            + Add Vow
          </Button>
        }
      >
        {vows.length === 0 ? (
          <div className="py-8 text-center text-xs text-secondary italic bg-subtle/50 rounded-2xl border border-dashed border-theme mt-2">
            No vows yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
            {vows.map((vow) => {
              const isDone = vow.status === 'Completed';
              return (
                <div
                  key={vow._id}
                  className={`p-4 rounded-[22px] border transition-all flex items-start justify-between gap-3 ${isDone
                    ? 'bg-subtle/40 border-theme opacity-75'
                    : 'bg-surface border-theme card-shadow'
                    }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleVow(vow._id, vow.status)}
                      className={`mt-0.5 p-1 rounded-xl border transition-colors cursor-pointer ${isDone
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-theme text-transparent hover:border-emerald-500'
                        }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <div>
                      <p
                        className={`text-sm font-bold ${isDone ? 'line-through text-secondary' : 'text-primary'
                          }`}
                      >
                        {vow.title}
                      </p>
                      {vow.targetDate && (
                        <p className="text-[13px] text-secondary flex items-center gap-1 mt-1 font-medium">
                          <Calendar className="w-3 h-3 text-accent" /> Target: {vow.targetDate}
                        </p>
                      )}
                      {vow.notes && (
                        <p className="text-xs text-secondary italic mt-1.5">
                          "{vow.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEditVow(vow)}
                      className="icon-btn"
                      title="Edit vow"
                      aria-label="Edit vow"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVow(vow._id)}
                      className="icon-btn icon-btn-danger"
                      title="Delete vow"
                      aria-label="Delete vow"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* The missed count of one prayer */}
      <Modal
        isOpen={Boolean(editPrayer)}
        onClose={() => setEditPrayer(null)}
        title={`${editPrayer && nameOf(editPrayer, t)}: ${t('qada.editQadaBaseline')}`}
        subtitle={t('qada.editQadaSubtitle')}
        icon={Clock}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleSaveEdit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <NumberField label={t('qada.totalOwed')} hint={t('qada.totalOwedDesc')} stepBy={1} step="1" inputMode="numeric" value={totalOwedInput} onChange={setTotalOwedInput} inputClassName="!text-lg !font-extrabold" required data-autofocus />
            <NumberField label={t('qada.totalCompleted')} stepBy={1} step="1" inputMode="numeric" value={totalCompletedInput} onChange={setTotalCompletedInput} inputClassName="!text-lg !font-extrabold" required />
          </div>

          <More label={t('qada.calcFromRange')}>
            <Choices label={t('form.presets')} as="strip" value={periodOf(qadaStartDate, qadaEndDate)} onChange={(p) => setEditRange(...lastMonths(PERIODS[p]))} options={periodOptions} />
            <div className="grid grid-cols-2 gap-3">
              <DateInput label={t('qada.startDate')} value={qadaStartDate} max={qadaEndDate || undefined} onChange={(v) => setEditRange(v, qadaEndDate)} quickToday={false} />
              <DateInput label={t('qada.endDate')} value={qadaEndDate} min={qadaStartDate || undefined} onChange={(v) => setEditRange(qadaStartDate, v)} />
            </div>
          </More>

          <label className="flex items-start gap-3 p-4 rounded-[20px] bg-subtle cursor-pointer">
            <input type="checkbox" checked={applyToAllPrayers} onChange={(e) => setApplyToAllPrayers(e.target.checked)} className="w-5 h-5 mt-0.5 shrink-0 accent-[var(--color-accent)] cursor-pointer" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-primary">{t('qada.applyToAllPrayers')}</span>
              <span className="block text-[13px] text-muted mt-0.5">{t('qada.applyToAllDesc')}</span>
            </span>
          </label>

          <ModalFooter />
        </ModalForm>
      </Modal>

      {/* Lifetime Qada Calculator Modal */}
      <Modal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        title={t('qada.lifetimeQadaCalc')}
        subtitle={t('qada.lifetimeQadaSubtitle')}
        icon={Calculator}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleApplyCalculator}>
          <p className="text-sm text-secondary">{t('qada.fiqhMethodDesc')}</p>

          <Choices label={t('form.presets')} as="strip" value={periodOf(calcStartDate, calcEndDate)} onChange={(p) => setCalcRange(...lastMonths(PERIODS[p]))} options={periodOptions} />
          <div className="grid grid-cols-2 gap-3">
            <DateInput label={t('qada.startDate')} value={calcStartDate} max={calcEndDate || undefined} onChange={setCalcStartDate} quickToday={false} required />
            <DateInput label={t('qada.endDate')} value={calcEndDate} min={calcStartDate || undefined} onChange={setCalcEndDate} required />
          </div>

          <NumberField
            label={t('qada.excusedDays')}
            optional
            hint={t('qada.excusedDaysDesc')}
            unit={t('form.days')}
            step="1"
            inputMode="numeric"
            max={calcDays || undefined}
            value={calcExcusedDays}
            onChange={setCalcExcusedDays}
            placeholder="0"
          />

          <Choices
            label={t('qada.applyToSelected')}
            action={
              <LabelAction onClick={() => setCalcSelectedPrayers(calcSelectedPrayers.length === ALL_PRAYERS.length ? [] : ALL_PRAYERS)}>
                {calcSelectedPrayers.length === ALL_PRAYERS.length ? t('qada.deselectAll') : t('qada.selectAll')}
              </LabelAction>
            }
            value={calcSelectedPrayers}
            onChange={(p) => setCalcSelectedPrayers(toggle(calcSelectedPrayers, p))}
            options={ALL_PRAYERS.map((p) => ({ value: p, label: nameOf(p, t) }))}
          />

          {calcMissed > 0 ? (
            <Summary tone="teal" label={t('form.missedPerPrayer')} value={num(calcMissed)} note={`${t('form.missedTotal')}: ${num(calcMissed * calcSelectedPrayers.length)} · ${t('form.replacesTotal')}`} />
          ) : (
            <p className="p-4 rounded-[20px] bg-subtle text-sm text-secondary">{t('qada.selectDatesPrompt')}</p>
          )}

          <ModalFooter disabled={calcMissed <= 0 || calcSelectedPrayers.length === 0} />
        </ModalForm>
      </Modal>

      {/* New / Edit Vow Modal */}
      <Modal
        isOpen={isVowModalOpen}
        onClose={() => setIsVowModalOpen(false)}
        title={editingVowId ? t('qada.editSpiritualVow') : t('qada.recordNewVow')}
        subtitle={t('islamic.vowSubtitle')}
        icon={ShieldCheck}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleSaveVow}>
          <Field label={t('qada.vowDescriptionReq')}>
            <input type="text" value={vowDescription} onChange={(e) => setVowDescription(e.target.value)} placeholder={t('form.vowPlaceholder')} className="input-base" required data-autofocus />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <DateInput label={t('islamic.vowTargetDate')} optional value={vowTargetDate} onChange={setVowTargetDate} quickToday={false} />
            <Field label={t('qada.relatedSalah')}>
              <select value={vowRelatedSalah} onChange={(e) => setVowRelatedSalah(e.target.value)} className="select-base">
                <option value="All">{t('qada.allPrayers')}</option>
                {ALL_PRAYERS.map((p) => <option key={p} value={p}>{nameOf(p, t)}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t('qada.vowNotes')} optional>
            <textarea rows={3} value={vowNotes} onChange={(e) => setVowNotes(e.target.value)} placeholder={t('qada.vowNotesPlaceholder')} className="textarea-base" />
          </Field>
          <ModalFooter submitLabel={editingVowId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default QadaMatrix;
