import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatDuration } from '../utils/hijri';
import { LogHeader, LogList, LogRow } from '../components/Log';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, SuggestField, Summary } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { DateInput } from '../components/DateInput';
import { getFormattedDate } from '../utils/dateHelpers';
import { showTime } from '../utils/eventTime';
import { useNewEntry } from '../hooks/useNewEntry';
import { useTimer } from '../hooks/useTimer';
import { timeSpanFor } from '../utils/startingValues';
import { timerSpan } from '../utils/timer';
import { TimerControl } from '../components/TimerControl';
import { PickerInput } from '../components/LocalInputs';
import {
  Clock,
  Plus,
  AlertTriangle,
} from 'lucide-react';

const CATEGORIES = ['Work', 'Study', 'Fitness', 'Islamic', 'Personal Task', 'Social', 'Sleep', 'Time Waste', 'Other'];

// Bar colours for the Focus tile.
const CATEGORY_HEX = {
  Work: '#7B6FF0',
  Study: '#B79CFF',
  Fitness: '#3DBFA8',
  Islamic: '#5CC8E0',
  'Personal Task': '#8FB3FF',
  Personal: '#8FB3FF',
  Social: '#F0A85A',
  Sleep: '#F2876F',
  'Time Waste': '#E8735A',
  Other: '#9792B0',
};

export const TimeTracker = ({ selectedDate }) => {
  const { t, language, num } = useLanguage();
  const { user } = useAuth();
  const currentDate = selectedDate || getFormattedDate();


  const [logs, setLogs] = useState(() => getLocalCache(`/time-tracker/logs?date=${currentDate}`)?.data || []);
  const [summary, setSummary] = useState(() => getLocalCache(`/time-tracker/summary?date=${currentDate}`)?.data || { totalMinutes: 0, byCategory: {} });
  const [activitiesList, setActivitiesList] = useState(() => getLocalCache('/time-tracker/activities')?.data || []);
  const [loading, setLoading] = useState(() => !getLocalCache(`/time-tracker/logs?date=${currentDate}`));

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const { timer, clear: clearTimer } = useTimer();
  const [fromTimer, setFromTimer] = useState(false); // The open form saves the timer.

  // Form State
  const [formDate, setFormDate] = useState(currentDate);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Work');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [notes, setNotes] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const getCurrentTimeString = () => {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  };

  const [loadError, setLoadError] = useState(false);
  const fetchLogs = useCallback(async (showLoading = true) => {
    const hasCache = getLocalCache(`/time-tracker/logs?date=${currentDate}`);
    if (showLoading && !hasCache) setLoading(true);

    try {
      const [logsRes, summaryRes, actRes] = await Promise.all([
        api.get(`/time-tracker/logs?date=${currentDate}`),
        api.get(`/time-tracker/summary?date=${currentDate}`),
        api.get('/time-tracker/activities'),
      ]);
      setLocalCache(`/time-tracker/logs?date=${currentDate}`, logsRes.data || []);
      setLocalCache(`/time-tracker/summary?date=${currentDate}`, summaryRes.data || { totalMinutes: 0, byCategory: {} });
      setLocalCache('/time-tracker/activities', actRes.data || []);

      setLogs(logsRes.data || []);
      setLoadError(false);
      setSummary(summaryRes.data || { totalMinutes: 0, byCategory: {} });
      setActivitiesList(actRes.data || []);
    } catch (err) {
      console.error('Failed to fetch time tracker data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    fetchLogs(true);
  }, [fetchLogs]);
  useSyncRefresh(() => fetchLogs(false), currentDate);

  // Sort logs chronologically by start time
  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => {
      const aStart = a.startTime || '00:00';
      const bStart = b.startTime || '00:00';
      return aStart.localeCompare(bStart);
    });
  }, [logs]);

  // Compute gaps and continuity statistics between consecutive tasks
  const timeBlockAnalysis = useMemo(() => {
    let totalGaps = 0;
    let totalGapMinutes = 0;
    let conjugatedCount = 0;

    const items = [];

    for (let i = 0; i < sortedLogs.length; i++) {
      const current = sortedLogs[i];
      const next = sortedLogs[i + 1];

      let gapMinutes = 0;
      let isConjugated = false;
      let hasGap = false;
      let isOverlap = false;

      if (next && current.endTime && next.startTime) {
        const [cEndH, cEndM] = current.endTime.split(':').map(Number);
        const [nStartH, nStartM] = next.startTime.split(':').map(Number);

        const currentEndMins = (cEndH || 0) * 60 + (cEndM || 0);
        const nextStartMins = (nStartH || 0) * 60 + (nStartM || 0);

        gapMinutes = nextStartMins - currentEndMins;

        if (gapMinutes === 0) {
          isConjugated = true;
          conjugatedCount += 1;
        } else if (gapMinutes > 0) {
          hasGap = true;
          totalGaps += 1;
          totalGapMinutes += gapMinutes;
        } else {
          isOverlap = true;
        }
      }

      items.push({
        log: current,
        nextLog: next,
        gapMinutes,
        isConjugated,
        hasGap,
        isOverlap,
        gapStartTime: current.endTime,
        gapEndTime: next ? next.startTime : null,
      });
    }

    return {
      items,
      totalGaps,
      totalGapMinutes,
      conjugatedCount,
    };
  }, [sortedLogs]);

  const openCreateModal = () => {
    setEditingLog(null);
    setFromTimer(false);
    setFormDate(currentDate);
    setTitle('');
    setCategory('Work');
    setNotes('');

    const span = timeSpanFor(currentDate, logs);
    setStartTime(span.startTime);
    setEndTime(span.endTime);

    setIsModalOpen(true);
  };

  const openCreateModalWithRange = (customStart, customEnd) => {
    setEditingLog(null);
    setFromTimer(false);
    setFormDate(currentDate);
    setTitle('');
    setCategory('Work');
    setNotes('');
    setStartTime(customStart || '09:00');
    setEndTime(customEnd || '10:00');
    setIsModalOpen(true);
  };

  useNewEntry((kind) => {
    openCreateModal();
    if (kind !== 'timer' || !timer) return;
    const span = timerSpan(timer);
    setFormDate(span.date);
    setStartTime(span.startTime);
    setEndTime(span.endTime);
    setFromTimer(true);
  }, !loading);

  const openEditModal = (log) => {
    setEditingLog(log);
    setFromTimer(false);
    setFormDate(log.date);
    setTitle(log.title || log.activity || '');
    setCategory(log.category);
    setStartTime(log.startTime || '09:00');
    setEndTime(log.endTime || '10:00');
    setNotes(log.notes || '');
    setIsModalOpen(true);
  };

  const calculateLiveDuration = () => {
    if (!startTime || !endTime) return 0;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    let diff = eh * 60 + em - (sh * 60 + sm);
    if (diff < 0) diff += 24 * 60;
    return diff;
  };

  const liveDuration = calculateLiveDuration();

  const handleSubmit = async () => {
    if (!title.trim()) return;

    const payload = {
      date: formDate,
      category,
      title: title.trim(),
      activity: title.trim(),
      startTime,
      endTime,
      durationMinutes: liveDuration || 30,
      notes: notes.trim(),
    };

    if (!user) {
      const mockLog = {
        _id: editingLog?._id || `guest-log-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingLog) {
        setLogs((prev) => prev.map((l) => (l._id === editingLog._id ? mockLog : l)));
        notifyGuestAction();
      } else {
        setLogs((prev) => [...prev, mockLog]);
        notifyGuestAction();
      }
      if (fromTimer) clearTimer();
      setIsModalOpen(false);
      return;
    }

    try {
      if (editingLog) {
        const res = await api.put(`/time-tracker/logs/${editingLog._id}`, payload);
        if (res.data) {
          setLogs((prev) => prev.map((l) => (l._id === editingLog._id ? res.data : l)));
        }
        notifyUpdated('Time log');
      } else {
        const res = await api.post('/time-tracker/logs', payload);
        if (res.data) {
          setLogs((prev) => [...prev, res.data]);
        }
        if (fromTimer) clearTimer();
        notifyCreated('Time log');
      }
      setIsModalOpen(false);
      fetchLogs(false);
    } catch (err) {
      console.error('Failed to save time log', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDelete = async (logId) => {
    const log = logs.find((l) => l._id === logId);
    const confirmed = await confirmDelete('time', log?.title || log?.activity);
    if (!confirmed) return;

    setLogs((prev) => prev.filter((l) => l._id !== logId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/time-tracker/logs/${logId}`);
      notifyDeleted('Time log');
      fetchLogs(false);
    } catch (err) {
      console.error('Failed to delete time log', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchLogs(false);
    }
  };

  const totalMins = summary.totalMinutes || 0;
  const usedCategories = Object.entries(summary.byCategory || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const productiveMins = (summary.byCategory?.Work || 0) + (summary.byCategory?.Study || 0);
  const healthMins = (summary.byCategory?.Fitness || 0) + (summary.byCategory?.Islamic || 0);

  const filteredSuggestions = activitiesList.filter(
    (act) => act.toLowerCase().includes(title.toLowerCase()) && act.toLowerCase() !== title.toLowerCase()
  );

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <BentoHeader
        title={t('growth.focusTitle', 'Focus')}
        subtitle={formatLongDate(currentDate, language)}
        actions={
          <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('time.startTimer', 'Log time')}
          </button>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchLogs(false)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Tile tone="ink" title={t('today.timeLogged', 'Time logged')} className="col-span-2 lg:row-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big className="text-[3rem]">{formatDuration(totalMins, language)}</Big>
            <Meta className="pb-1">{t(logs.length === 1 ? 'growth.blockOne' : 'growth.blocks', '{n} blocks').replace('{n}', num(logs.length))}</Meta>
          </div>
          {usedCategories.length > 0 ? (
            <>
              <div className="flex h-3.5 rounded-full overflow-hidden bg-white/10" aria-hidden="true">
                {usedCategories.map(([name, mins]) => (
                  <span key={name} style={{ width: `${(mins / totalMins) * 100}%`, background: CATEGORY_HEX[name] || CATEGORY_HEX.Other }} />
                ))}
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {usedCategories.map(([name, mins]) => (
                  <li key={name} className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-[4px] shrink-0" style={{ background: CATEGORY_HEX[name] || CATEGORY_HEX.Other }} aria-hidden="true" />
                    <span className="font-semibold truncate">{t(`logs.categories.${name}`, name)}</span>
                    <span className="text-[var(--tile-ink-muted)] ms-auto">{formatDuration(mins, language)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Meta className="text-[var(--tile-ink-muted)]">{t('time.noLogs', 'No time logged today')}</Meta>
          )}
          <TimerControl page="/time-tracker" className="mt-auto" />
        </Tile>
        <Tile tone="indigo" title={t('growth.productive', 'Work & study')}>
          <Big>{formatDuration(productiveMins, language)}</Big>
          <Meta className="mt-auto">{t('growth.productiveHint', 'Productive hours today')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('growth.healthDeen', 'Health & Deen')}>
          <Big>{formatDuration(healthMins, language)}</Big>
          <Meta className="mt-auto">{t('growth.healthDeenHint', 'Fitness and Islamic time')}</Meta>
        </Tile>
        <Tile tone="coral" title={t('growth.gaps', 'Untracked gaps')}>
          <Big>{formatDuration(timeBlockAnalysis.totalGapMinutes || 0, language)}</Big>
          <Meta className="mt-auto">{t('growth.gapsHint', '{n} gaps between blocks').replace('{n}', num(timeBlockAnalysis.totalGaps || 0))}</Meta>
        </Tile>
        <Tile title={t('growth.topCategory', 'Top category')}>
          <Big className="text-[1.75rem]">{usedCategories[0] ? t(`logs.categories.${usedCategories[0][0]}`, usedCategories[0][0]) : '—'}</Big>
          <Meta className="mt-auto text-muted">{t('growth.topCategoryHint', 'Where most time went')}</Meta>
        </Tile>
      </div>

      {/* The day in order, with the time in between */}
      <div className="space-y-3">
        <LogHeader title={t('time.todaysLogs')} count={logs.length} />

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={Clock}
            title={t('time.noTimeLogsToday', 'No time logged today')}
            description={t('time.noTimeLogsDesc', 'Add what you did and when, and it will show here.')}
            actionText={t('time.startTimer', 'Log time')}
            onAction={openCreateModal}
          />
        ) : (
          <LogList>
            {timeBlockAnalysis.items.map(({ log, hasGap, gapMinutes, gapStartTime, gapEndTime }, i) => {
              const before = timeBlockAnalysis.items[i - 1];
              return (
                <React.Fragment key={log._id}>
                  <LogRow
                    lead={
                      <span className="flex items-stretch gap-2.5 shrink-0 min-h-10">
                        <span className="w-[4.25rem] flex flex-col justify-center text-end text-[13px] leading-tight tabular-nums">
                          <span className="font-bold text-primary">{showTime(log.startTime, language)}</span>
                          <span className="text-muted">{showTime(log.endTime, language)}</span>
                        </span>
                        <span className="w-1.5 rounded-full" style={{ background: CATEGORY_HEX[log.category] || CATEGORY_HEX.Other }} aria-hidden="true" />
                      </span>
                    }
                    title={log.title || log.activity || t(`logs.categories.${log.category}`, log.category)}
                    meta={[t(`logs.categories.${log.category}`, log.category)]}
                    value={formatDuration(log.durationMinutes, language)}
                    note={log.notes}
                    onEdit={() => openEditModal(log)}
                    onDelete={() => handleDelete(log._id)}
                    deleteLabel={t('time.deleteLog', 'Delete entry')}
                  >
                    {(before?.isOverlap || log.isOverlap) && (
                      <p className="text-[13px] font-semibold text-[var(--tone-coral-fg)] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {before?.isOverlap
                          ? t('logs.overlap').replace('{d}', formatDuration(Math.abs(before.gapMinutes), language))
                          : t('logs.overlaps')}
                      </p>
                    )}
                  </LogRow>
                  {hasGap && (
                    <li className="mx-2 my-1 ps-3 pe-1 rounded-md border border-dashed border-theme-strong flex items-center justify-between gap-2 text-[13px] text-muted">
                      {t('logs.untracked').replace('{d}', formatDuration(gapMinutes, language))}
                      <button
                        type="button"
                        onClick={() => openCreateModalWithRange(gapStartTime, gapEndTime)}
                        aria-label={`${t('logs.fillGap')}: ${showTime(gapStartTime, language)} – ${showTime(gapEndTime, language)}`}
                        className="h-9 px-3 rounded-full inline-flex items-center gap-1 font-semibold text-accent hover:bg-subtle cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        {t('logs.fillGap')}
                      </button>
                    </li>
                  )}
                </React.Fragment>
              );
            })}
          </LogList>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLog ? t('time.editLog') : t('time.addTimeTracker', 'Log time')}
        icon={Clock}
        size="md"
      >
        <ModalForm onSubmit={handleSubmit}>
          <SuggestField
            label={t('time.taskName', 'Task')}
            placeholder={t('time.taskPlaceholder', 'e.g. Quran, gym, homework')}
            value={title}
            onChange={setTitle}
            suggestions={filteredSuggestions}
            open={showSuggestions}
            onOpenChange={setShowSuggestions}
            onPick={setTitle}
            required
          />

          <Choices label={t('common.category', 'Category')} value={category} onChange={setCategory} options={(CATEGORIES.includes(category) ? CATEGORIES : [category, ...CATEGORIES]).map((c) => ({ value: c, label: t(`logs.categories.${c}`, c) }))} />

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('time.startTime', 'Start')} action={<LabelAction onClick={() => setStartTime(getCurrentTimeString())}>{t('form.now')}</LabelAction>}>
              <PickerInput type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="input-base" required />
            </Field>
            <Field label={t('time.endTime', 'End')} action={<LabelAction onClick={() => setEndTime(getCurrentTimeString())}>{t('form.now')}</LabelAction>}>
              <PickerInput type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="input-base" required />
            </Field>
          </div>

          <Summary
            label={t('time.computedDuration', 'Total')}
            value={formatDuration(liveDuration, language)}
            note={startTime && endTime && endTime < startTime ? t('form.overnight') : undefined}
          />

          <DateInput label={t('common.date', 'Date')} value={formDate} onChange={setFormDate} required />

          <Field label={t('common.notes', 'Notes')} optional>
            <textarea rows={2} placeholder={t('time.notesPlaceholder', 'e.g. Finished chapter 3')} value={notes} onChange={(e) => setNotes(e.target.value)} className="textarea-base" />
          </Field>

          <ModalFooter submitLabel={editingLog ? t('settings.saveChanges') : undefined} disabled={!liveDuration} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default TimeTracker;
