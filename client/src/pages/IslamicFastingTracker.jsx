import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { LogList, LogRow } from '../components/Log';
import { ShowMore } from '../components/ShowMore';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, FormError, More } from '../components/FormKit';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { serverMessage } from '../i18n/serverMessages';
import { DateInput } from '../components/DateInput';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { fastTypeFor } from '../utils/startingValues';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { showTime, toTimeValue } from '../utils/eventTime';
import { formatHijri, formatLongDate } from '../utils/hijri';
import { PickerInput } from '../components/LocalInputs';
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
  Star,
} from 'lucide-react';

const FAST_CATEGORIES = [
  {
    id: 'ramadan',
    labelKey: 'islamic.fastTypes.ramadan',
    shortKey: 'islamic.fastTypesShort.ramadan',
    icon: Moon,
    defaultName: 'Ramadan (Farz)',
  },
  {
    id: 'sunnah_mon_thu',
    labelKey: 'islamic.fastTypes.sunnah_mon_thu',
    shortKey: 'islamic.fastTypesShort.sunnah_mon_thu',
    icon: Star,
    defaultName: 'Mon & Thu Sunnah',
  },
  {
    id: 'ayyam_al_beed',
    labelKey: 'islamic.fastTypes.ayyam_al_beed',
    shortKey: 'islamic.fastTypesShort.ayyam_al_beed',
    icon: Moon,
    defaultName: 'Ayyam al-Beed (13-15)',
  },
  {
    id: 'shawwal',
    labelKey: 'islamic.fastTypes.shawwal',
    shortKey: 'islamic.fastTypesShort.shawwal',
    icon: Star,
    defaultName: '6 Days of Shawwal',
  },
  {
    id: 'ashura',
    labelKey: 'islamic.fastTypes.ashura',
    shortKey: 'islamic.fastTypesShort.ashura',
    icon: ShieldCheck,
    defaultName: "Ashura & Tasu'a",
  },
  {
    id: 'arafah',
    labelKey: 'islamic.fastTypes.arafah',
    shortKey: 'islamic.fastTypesShort.arafah',
    icon: Compass,
    defaultName: 'Day of Arafah',
  },
  {
    id: 'qada',
    labelKey: 'islamic.fastTypes.qada',
    shortKey: 'islamic.fastTypesShort.qada',
    icon: RotateCcw,
    defaultName: 'Qada Make-up',
  },
  {
    id: 'nazr',
    labelKey: 'islamic.fastTypes.nazr',
    shortKey: 'islamic.fastTypesShort.nazr',
    icon: Heart,
    defaultName: 'Nazr (Vow)',
  },
  {
    id: 'nafl',
    labelKey: 'islamic.fastTypes.nafl',
    shortKey: 'islamic.fastTypesShort.nafl',
    icon: Star,
    defaultName: 'Nafl / Voluntary',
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
  const { t, language, num } = useLanguage();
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

  const [loadError, setLoadError] = useState(false);
  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [fastsRes, fastSummaryRes] = await Promise.all([
        api.get('/islamic/fasts'),
        api.get('/islamic/fasts/summary'),
      ]);
      setFastLogs(fastsRes.data || []);
      setLoadError(false);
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
      setLoadError(isLoadFailure(err));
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
    const chosenType = type || todayFast?.type || fastTypeFor(activeDate);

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
      notifyError(err, t('toast.saveFailed'));
      setFastLogs(prevLogs);
    }
  };

  const handleOpenCreateFastModal = (defaultType = fastTypeFor(activeDate)) => {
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
      setModalError(serverMessage(language, err.response?.data?.message) || t('toast.saveFailed'));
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
      notifyError(err, t('toast.deleteFailed'));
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
          <button type="button" onClick={() => handleOpenCreateFastModal()} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('islamic.logFast', 'Log Fast')}
          </button>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today */}
        <Tile tone="teal" title={t('deen.fastToday', 'Today')} className="col-span-2 lg:row-span-2">
          <div className="flex items-center gap-3">
            <span
              className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${
                todayStatus === 'completed' ? 'bg-emerald-600 text-white' : todayStatus === 'fasting' ? 'bg-amber-400 text-amber-950' : 'bg-surface text-emerald-600'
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
              className={`${pill.base} ${todayStatus === 'fasting' ? 'bg-amber-400 text-amber-950' : pill.surface}`}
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
                className={`${pill.base} ${pill.surface} w-11 px-0 !text-[var(--color-danger)]`}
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

      {/* Kinds of fasts */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-primary tracking-tight">{t('islamic.sunnahGuideTitle', 'Kinds of fasts')}</h2>
          <p className="m-0 text-sm text-muted">{t('islamic.tapToLog')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FAST_CATEGORIES.map((cat) => {
            const count =
              fastSummary.breakdown?.[cat.id] ||
              fastLogs.filter((f) => f.type === cat.id && f.status === 'completed').length;
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleOpenCreateFastModal(cat.id)}
                className="p-4 rounded-xl bg-surface card-shadow text-start flex items-center gap-3 cursor-pointer transition-colors hover:bg-[var(--color-surface-hover)]"
              >
                <span className="w-11 h-11 rounded-2xl bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-primary leading-snug">{t(cat.shortKey, cat.defaultName)}</span>
                  <span className="block text-sm text-muted">{t(`islamic.fastTypesAbout.${cat.id}`)}</span>
                </span>
                {count > 0 && (
                  <span className="shrink-0 text-sm font-semibold text-secondary">
                    {num(count)} {t('goals.done')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <Tile title={t('islamic.fastHistory', 'Fasting History & Logs')}>
        {fastLogs.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted mb-4">{t('islamic.noFastsDesc')}</p>
            <Button variant="primary" size="sm" icon={Plus} onClick={() => handleOpenCreateFastModal()}>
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
      </Tile>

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
                <PickerInput type="time" value={fastSuhoorTime} onChange={(e) => setFastSuhoorTime(e.target.value)} className="input-base" />
              </Field>
              <Field label={t('islamic.iftarTimeLabel')} optional>
                <PickerInput type="time" value={fastIftarTime} onChange={(e) => setFastIftarTime(e.target.value)} className="input-base" />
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
