import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from './Card';
import { Button } from './Button';
import { Badge } from './Badge';
import tokenStore from '../utils/authToken';
import { useLanguage } from '../context/LanguageContext';
import {
  Clock,
  Play,
  Square,
  RotateCcw,
  Utensils,
  Moon,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Plus,
  Minus,
  X,
  Trophy,
  BarChart2,
  Eye,
  EyeOff,
  Edit2,
  Calendar,
  Check,
} from 'lucide-react';
import {
  getFastingStats,
  getFastingState,
  fetchFastingData,
  updateFastingState,
  recordEndedFast,
  correctFast,
  adjustFastingCount,
  subscribeFastingUpdates,
} from '../utils/fastingService';
import { goalEnd, isTooLong, isValidEnd } from '../utils/fasting';
import { notifyError } from '../utils/alerts';
import { Modal, ModalFooter, ModalForm } from './Modal';
import { dateFormatter, formatHourOf, formatTime } from '../utils/locale';
import { Field, LabelAction } from './FormKit';
import { NumberBox, PickerInput } from './LocalInputs';

export const FastingTimer = ({
  compact = false,
  allowBlur = false,
  isBlurred: controlledBlurred,
  onToggleBlur,
}) => {
  const { t, language, num, percent, digits } = useLanguage();
  const navigate = useNavigate();

  const [internalBlurred, setInternalBlurred] = useState(false);
  const isBlurred = controlledBlurred !== undefined ? controlledBlurred : internalBlurred;

  const handleToggleBlur = (e) => {
    e?.stopPropagation?.();
    if (onToggleBlur) {
      onToggleBlur(!isBlurred);
    } else {
      setInternalBlurred(!internalBlurred);
    }
  };

  const FASTING_PROTOCOLS = [
    { id: '16:8', label: digits('16:8'), fastHours: 16, eatHours: 8 },
    { id: '18:6', label: t('fasting.protocolExtended'), fastHours: 18, eatHours: 6 },
    { id: '20:4', label: t('fasting.protocolWarrior'), fastHours: 20, eatHours: 4 },
    { id: '12:12', label: t('fasting.protocolCircadian'), fastHours: 12, eatHours: 12 },
    { id: '24:0', label: t('fasting.protocolOMAD'), fastHours: 24, eatHours: 0 },
    { id: 'custom', label: t('fasting.protocolCustom'), fastHours: 16, eatHours: 8 },
  ];

  const hours = (n) => t('units.hours').replace('{n}', num(n));
  const minutes = (n) => t('units.minutes').replace('{n}', num(n));
  const showDay = (date) => dateFormatter(language, { month: 'short', day: 'numeric' }).format(date);
  // "16:8" in the reader's digits; the custom plan has a name instead.
  const planName = (id) => (id === 'custom' ? t('fasting.protocolCustom') : digits(id));

  const [selectedProtocolId, setSelectedProtocolId] = useState('16:8');
  const [customHours, setCustomHours] = useState(16);
  const [showSettings, setShowSettings] = useState(false);
  const [fastingStats, setFastingStats] = useState(() => getFastingStats());
  const [endedSummary, setEndedSummary] = useState(null);
  const [fastingState, setFastingState] = useState(() => getFastingState());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Manual start date & time editor state
  const toLocalDatetimeValue = (date) => {
    const d = date ? new Date(date) : new Date();
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const [isEditingTime, setIsEditingTime] = useState(false);
  const [manualStartTime, setManualStartTime] = useState(() =>
    fastingState.startTime ? toLocalDatetimeValue(fastingState.startTime) : toLocalDatetimeValue(new Date())
  );

  const handleOpenTimeEditor = () => {
    const currentStart = fastingState.isActive && fastingState.startTime
      ? fastingState.startTime
      : new Date().toISOString();
    setManualStartTime(toLocalDatetimeValue(currentStart));
    setIsEditingTime(true);
  };

  const applyTimeOffset = (hoursOffset, minutesOffset = 0) => {
    const d = new Date();
    d.setHours(d.getHours() + hoursOffset);
    d.setMinutes(d.getMinutes() + minutesOffset);
    setManualStartTime(toLocalDatetimeValue(d));
  };

  const setYesterdayEvening = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    d.setHours(20, 0, 0, 0);
    setManualStartTime(toLocalDatetimeValue(d));
  };

  const handleSaveManualTime = async () => {
    if (!manualStartTime) return;
    const newDate = new Date(manualStartTime);
    if (isNaN(newDate.getTime())) return;

    if (fastingState.isActive) {
      const updatedState = {
        ...fastingState,
        startTime: newDate.toISOString(),
        targetHours: activeTargetHours,
      };
      setFastingState(updatedState);
      await updateFastingState(updatedState);
    } else {
      const newState = {
        isActive: true,
        startTime: newDate.toISOString(),
        protocolId: selectedProtocolId,
        targetHours: activeTargetHours,
      };
      setFastingState(newState);
      await updateFastingState(newState);
    }
    setIsEditingTime(false);
  };

  // Fetch fresh fasting data on mount and poll for cross-device updates
  useEffect(() => {
    fetchFastingData().then((res) => {
      if (res?.activeState) setFastingState(res.activeState);
      if (res?.stats) setFastingStats(res.stats);
    });

    // Cross-device periodic sync every 20 seconds
    const syncInterval = setInterval(() => {
      if (tokenStore.hasToken()) {
        fetchFastingData().then((res) => {
          if (res?.activeState) setFastingState(res.activeState);
          if (res?.stats) setFastingStats(res.stats);
        });
      }
    }, 20000);

    return () => clearInterval(syncInterval);
  }, []);

  // Subscribe to real-time fasting updates across tabs/components/storage events
  useEffect(() => {
    const unsub = subscribeFastingUpdates(({ stats, state }) => {
      if (stats) setFastingStats(stats);
      if (state) setFastingState(state);
    });
    return unsub;
  }, []);

  // If fasting state has a protocol saved, reflect it in UI
  useEffect(() => {
    if (fastingState?.protocolId) {
      setSelectedProtocolId(fastingState.protocolId);
      if (fastingState.protocolId === 'custom' && fastingState.targetHours) {
        setCustomHours(fastingState.targetHours);
      }
    }
  }, [fastingState?.protocolId, fastingState?.targetHours]);

  // Live timer tick
  useEffect(() => {
    let interval = null;
    if (fastingState.isActive && fastingState.startTime) {
      const updateElapsed = () => {
        const start = new Date(fastingState.startTime).getTime();
        const now = Date.now();
        const diff = Math.max(0, Math.floor((now - start) / 1000));
        setElapsedSeconds(diff);
      };
      updateElapsed();
      interval = setInterval(updateElapsed, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(interval);
  }, [fastingState]);

  const activeTargetHours = fastingState.isActive
    ? fastingState.targetHours || 16
    : selectedProtocolId === 'custom'
    ? Number(customHours) || 16
    : FASTING_PROTOCOLS.find((p) => p.id === selectedProtocolId)?.fastHours || 16;

  const handleStart = async () => {
    setEndedSummary(null);
    const newState = {
      isActive: true,
      startTime: new Date().toISOString(),
      protocolId: selectedProtocolId,
      targetHours: activeTargetHours,
    };
    setFastingState(newState);
    await updateFastingState(newState);
  };

  // The fast whose real end is being asked: the running one (no id) or a saved one.
  const [askEnd, setAskEnd] = useState(null);
  const [realEnd, setRealEnd] = useState('');

  const openRealEnd = (fast) => {
    setRealEnd(toLocalDatetimeValue(goalEnd(fast)));
    setAskEnd(fast);
  };

  const finishFast = async (endTime, endChecked = false) => {
    if (fastingState.isActive && fastingState.startTime) {
      const result = await recordEndedFast({
        protocolId: fastingState.protocolId || selectedProtocolId,
        targetHours: activeTargetHours,
        startTime: fastingState.startTime,
        endTime,
        endChecked,
      });
      setEndedSummary(result);
    }

    setFastingState({ ...fastingState, isActive: false, startTime: null });
    setElapsedSeconds(0);
  };

  const handleStop = async () => {
    const fast = { startTime: fastingState.startTime, endTime: new Date(), targetHours: activeTargetHours };
    if (fast.startTime && isTooLong(fast)) openRealEnd(fast);
    else await finishFast(fast.endTime);
  };

  const handleSaveRealEnd = async () => {
    if (!isValidEnd(askEnd.startTime, realEnd)) return;
    try {
      if (askEnd.id) setFastingStats(await correctFast(askEnd.id, realEnd));
      else await finishFast(new Date(realEnd), true);
      setAskEnd(null);
    } catch (err) {
      notifyError(err, t('toast.saveFailed'));
    }
  };

  // Saved fasts that look like a timer left running.
  const longFasts = tokenStore.hasToken() ? (fastingStats.history || []).filter((f) => f.id && !f.endChecked && isTooLong(f)) : [];

  const realEndDialog = (
    <Modal isOpen={Boolean(askEnd)} onClose={() => setAskEnd(null)} title={t('fasting.realEndTitle')} icon={Clock} size="sm">
      {askEnd && (
        <ModalForm onSubmit={handleSaveRealEnd}>
          <p className="text-[15px] text-secondary">
            {t('fasting.realEndHint')
              .replace('{start}', `${showDay(new Date(askEnd.startTime))}, ${formatTime(new Date(askEnd.startTime), language)}`)
              .replace('{time}', hours(Math.round((new Date(askEnd.endTime) - new Date(askEnd.startTime)) / 3600000)))}
          </p>
          <Field
            label={t('fasting.realEndLabel')}
            hint={isValidEnd(askEnd.startTime, realEnd) ? undefined : t('fasting.realEndInvalid')}
            action={<LabelAction onClick={() => setRealEnd(toLocalDatetimeValue(askEnd.endTime))}>{t('fasting.realEndAsSaved')}</LabelAction>}
          >
            <PickerInput type="datetime-local" value={realEnd} onChange={(e) => setRealEnd(e.target.value)} />
          </Field>
          <ModalFooter disabled={!isValidEnd(askEnd.startTime, realEnd)} />
        </ModalForm>
      )}
    </Modal>
  );

  const handleReset = async () => {
    if (fastingState.isActive) {
      const resetState = {
        ...fastingState,
        startTime: new Date().toISOString(),
      };
      setFastingState(resetState);
      await updateFastingState(resetState);
    }
    setElapsedSeconds(0);
  };

  const handleProtocolChange = async (protId) => {
    setSelectedProtocolId(protId);
    const target =
      protId === 'custom'
        ? Number(customHours) || 16
        : FASTING_PROTOCOLS.find((p) => p.id === protId)?.fastHours || 16;

    if (fastingState.isActive) {
      const updatedState = {
        ...fastingState,
        protocolId: protId,
        targetHours: target,
      };
      setFastingState(updatedState);
      await updateFastingState(updatedState);
    }
  };

  const totalTargetSeconds = activeTargetHours * 3600;
  const progressPercent = Math.min(100, Math.round((elapsedSeconds / Math.max(1, totalTargetSeconds)) * 100));

  const hoursElapsed = Math.floor(elapsedSeconds / 3600);
  const minutesElapsed = Math.floor((elapsedSeconds % 3600) / 60);
  const secondsElapsed = elapsedSeconds % 60;

  const remainingSeconds = Math.max(0, totalTargetSeconds - elapsedSeconds);
  const hoursRemaining = Math.floor(remainingSeconds / 3600);
  const minutesRemaining = Math.floor((remainingSeconds % 3600) / 60);

  const eatingHours = Math.max(0, 24 - activeTargetHours);

  // SVG Circular Ring dimensions
  const size = compact ? 120 : 160;
  const strokeWidth = compact ? 8 : 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  const targetEndTime = fastingState.isActive && fastingState.startTime
    ? new Date(new Date(fastingState.startTime).getTime() + activeTargetHours * 3600 * 1000)
    : null;

  const startDateObj = fastingState.isActive && fastingState.startTime ? new Date(fastingState.startTime) : null;
  const startDateStr = startDateObj ? showDay(startDateObj) : '';
  const startTimeStr = startDateObj ? formatTime(startDateObj, language) : '';

  const endDateStr = targetEndTime ? showDay(targetEndTime) : '';
  const endTimeStr = targetEndTime ? formatTime(targetEndTime, language) : '';

  // Dynamic preview dates for manual editor
  const previewStartDateObj = manualStartTime ? new Date(manualStartTime) : null;
  const isPreviewValid = previewStartDateObj && !isNaN(previewStartDateObj.getTime());
  const previewTargetEndTime = isPreviewValid
    ? new Date(previewStartDateObj.getTime() + activeTargetHours * 3600 * 1000)
    : null;

  const previewStartDateStr = isPreviewValid
    ? showDay(previewStartDateObj)
    : '';
  const previewStartTimeStr = isPreviewValid
    ? formatTime(previewStartDateObj, language)
    : '';
  const previewEndDateStr = previewTargetEndTime
    ? showDay(previewTargetEndTime)
    : '';
  const previewEndTimeStr = previewTargetEndTime
    ? formatTime(previewTargetEndTime, language)
    : '';

  // Aggregate stats calculations
  const totalAttempted =
    fastingStats.completedCount + fastingStats.partialCount + fastingStats.earlyEndedCount;
  const completedRate =
    totalAttempted > 0 ? Math.round((fastingStats.completedCount / totalAttempted) * 100) : 0;

  if (compact) {
    const handleCompactClick = (e) => {
      if (e.target.closest('button')) return;
      navigate('/calories');
    };

    return (
      <div
        onClick={isBlurred ? (e) => handleToggleBlur(e) : handleCompactClick}
        className="p-3.5 sm:p-4 rounded-[22px] bg-surface flex flex-col justify-between gap-3.5 card-shadow transition-all duration-200 hover:shadow-md hover:border-theme-strong cursor-pointer relative"
      >
        {allowBlur && (
          <div className="absolute top-2.5 end-2.5 z-20">
            <button
              type="button"
              onClick={handleToggleBlur}
              className={`w-9 h-9 flex items-center justify-center rounded-full border transition-all duration-200 cursor-pointer ${
                isBlurred
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25 '
                  : 'text-secondary hover:text-primary hover:bg-subtle border-transparent hover:border-theme'
              }`}
              title={isBlurred ? t('today.unblur') : t('today.blur')}
              aria-label={isBlurred ? t('today.unblur') : t('today.blur')}
            >
              {isBlurred ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        <div className="relative flex flex-col justify-between h-full gap-3.5 flex-1">
          <div
            className={`flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0 transition-all duration-200 ${
              isBlurred ? 'filter blur-md select-none opacity-30 pointer-events-none' : ''
            }`}
          >
            <div className="relative flex items-center justify-center shrink-0">
              <svg width={size} height={size} className="transform -rotate-90">
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke="currentColor"
                  strokeWidth={strokeWidth}
                  className="text-subtle text-opacity-20 stroke-current"
                  fill="transparent"
                />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={fastingState.isActive ? 'var(--color-purple)' : 'var(--color-text-muted)'}
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-xs font-extrabold text-primary">
                  {fastingState.isActive ? percent(progressPercent) : t('fasting.off', 'Off')}
                </span>
                <span className="text-xs font-bold text-secondary">
                  {fastingState.isActive ? `${hours(hoursElapsed)} ${minutes(minutesElapsed)}` : planName(selectedProtocolId)}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className={`flex items-center gap-1.5 flex-wrap ${allowBlur ? 'pe-9' : ''}`}>
                <Badge variant={fastingState.isActive ? 'purple' : 'neutral'} size="xs">
                  {fastingState.isActive ? (
                    <span className="flex items-center gap-1">
                      <Moon className="w-3 h-3 text-purple-400" /> {t('fasting.fastingPhase', 'Fasting')} ({hours(activeTargetHours)})
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Utensils className="w-3 h-3 text-emerald-400" /> {t('fasting.eatingPhase')} ({hours(eatingHours)})
                    </span>
                  )}
                </Badge>
                {fastingStats.streak > 0 && (
                  <Badge variant="amber" size="xs">
                    <span className="flex items-center gap-1 font-bold">
                      <Flame className="w-3 h-3 text-amber-500 fill-amber-500" /> {t('today.streakLine').replace('{n}', num(fastingStats.streak))}
                    </span>
                  </Badge>
                )}
                <Badge variant="success" size="xs">
                  {t('fasting.completedIF')}: {num(fastingStats.completedCount)}
                </Badge>
                {fastingStats.partialCount > 0 && (
                  <Badge variant="warning" size="xs">
                    {t('fasting.partialFast')}: {num(fastingStats.partialCount)}
                  </Badge>
                )}
              </div>
              <p className="text-sm font-bold text-primary leading-tight">
                {fastingState.isActive
                  ? t('fasting.toEatingWindow').replace('{time}', `${hours(hoursRemaining)} ${minutes(minutesRemaining)}`)
                  : t('fasting.planLine').replace('{fast}', hours(activeTargetHours)).replace('{eat}', hours(eatingHours))}
              </p>
              <div className="text-[13px] text-secondary flex items-center gap-1.5 flex-wrap">
                {fastingState.isActive ? (
                  <>
                    <span>
                      {t('fasting.started', 'Started')}: <span className="font-semibold text-primary">{startDateStr}, {startTimeStr}</span>
                    </span>
                    <span className="text-secondary/60">·</span>
                    <span className="text-purple-600 dark:text-purple-400 font-bold">
                      {t('fasting.endsAt', 'Ends')}: {endDateStr}, {endTimeStr}
                    </span>
                  </>
                ) : (
                  <span>{t('fasting.protocolLabel', 'Plan')}: {planName(selectedProtocolId)}</span>
                )}
                {fastingStats.streak > 0 && (
                  <span className="text-amber-500 dark:text-amber-400 font-extrabold ml-1 inline-flex items-center gap-1">
                    · {t('today.streakLine').replace('{n}', num(fastingStats.streak))}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            className={`transition-all duration-200 ${
              isBlurred ? 'filter blur-md select-none opacity-30 pointer-events-none' : ''
            }`}
          >
            <Button
              variant={fastingState.isActive ? 'danger' : 'primary'}
              size="md"
              className="w-full justify-center shrink-0"
              icon={fastingState.isActive ? Square : Play}
              onClick={fastingState.isActive ? handleStop : handleStart}
            >
              {fastingState.isActive ? t('fasting.endFast', 'End Fast') : t('fasting.startFast', 'Start Fast')}
            </Button>
          </div>

          {isBlurred && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                handleToggleBlur(e);
              }}
              className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer bg-surface/20 backdrop-blur-[2px] rounded-2xl hover:bg-surface/30 transition-all group/blur"
              title={t('common.tapToShow')}
            >
              <span className="px-3 py-1.5 rounded-2xl bg-surface/90 border border-theme text-xs font-bold text-secondary shadow-md flex items-center gap-1.5 group-hover/blur:text-primary group-hover/blur:scale-105 transition-all">
                <Eye className="w-3.5 h-3.5 text-accent" /> {t('common.tapToShow')}
              </span>
            </div>
          )}
        </div>
        {realEndDialog}
      </div>
    );
  }

  return (
    <Card
      hover
      title={t('fasting.title')}
      subtitle={t('fasting.subtitle')}
      icon={Clock}
      badge={
        <div className="flex items-center gap-2">
          {fastingStats.streak > 0 && (
            <Badge variant="amber" size="xs">
              <span className="flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-500 fill-amber-500" /> {t('today.streakLine').replace('{n}', num(fastingStats.streak))}
              </span>
            </Badge>
          )}
          <Badge variant={fastingState.isActive ? 'purple' : 'neutral'} size="xs">
            {fastingState.isActive ? `${t('fasting.fastingPhase')} (${hours(activeTargetHours)})` : t('fasting.protocolReady')}
          </Badge>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className="p-1 rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors cursor-pointer"
            title={t('fasting.configProtocolCounts')}
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      }
    >
      {/* 2-Column Responsive Layout: Left = Timer & Controls, Right = Fasting Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 pt-2 pb-1 items-stretch">
        
        {/* COLUMN 1: Timer & Interactive Controls (7 cols on desktop) */}
        <div className="lg:col-span-7 flex flex-col justify-between p-4 sm:p-5 bg-subtle/50 rounded-[22px] /60 space-y-4">
          
          {/* Protocol Selector Tabs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-bold text-secondary">
                {t('fasting.selectProtocol')}
              </span>
              <span className="text-[13px] font-semibold text-primary">
                {FASTING_PROTOCOLS.find((p) => p.id === selectedProtocolId)?.label || t('fasting.protocolCustom')}
              </span>
            </div>
            <div className="w-full flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {FASTING_PROTOCOLS.map((prot) => (
                <button
                  key={prot.id}
                  type="button"
                  onClick={() => handleProtocolChange(prot.id)}
                  className={`px-3 py-1 rounded-2xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedProtocolId === prot.id
                      ? 'bg-[#4B3FD1] text-white shadow-sm shadow-[#4B3FD1]/30'
                      : 'bg-subtle hover:bg-surface text-secondary hover:text-primary '
                  }`}
                >
                  {planName(prot.id)}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Hours Configuration */}
          {selectedProtocolId === 'custom' && (
            <div className="w-full p-2.5 bg-surface rounded-2xl border border-theme flex items-center justify-between gap-3 text-xs animate-fade-in">
              <span className="font-bold text-secondary">{t('fasting.customTargetHours')}</span>
              <div className="flex items-center gap-2">
                <NumberBox
                  min="1"
                  max="72"
                  step="1"
                  value={customHours}
                  aria-label={t('fasting.customTargetHours')}
                  onChange={(typed) => {
                    const val = Math.max(1, Math.min(72, Number(typed) || 16));
                    setCustomHours(val);
                    if (fastingState.isActive) {
                      setFastingState((prev) => ({ ...prev, targetHours: val }));
                    }
                  }}
                  className="input-base w-20 py-1 text-center font-bold"
                />
                <span className="text-secondary font-medium">{t('fasting.hoursUnit')}</span>
              </div>
            </div>
          )}

          {/* Visual Circular Progress Ring */}
          <div className="relative flex items-center justify-center my-1">
            <svg width={size} height={size} className="transform -rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="var(--color-border)"
                strokeWidth={strokeWidth}
                fill="transparent"
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="var(--color-purple)"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-500 ease-out"
              />
            </svg>

            <div className="absolute flex flex-col items-center justify-center text-center">
              {fastingState.isActive ? (
                <>
                  <span className="text-2xl font-extrabold text-primary tracking-tight">
                    {digits([hoursElapsed, minutesElapsed, secondsElapsed].map((n) => String(n).padStart(2, '0')).join(':'))}
                  </span>
                  <span className="text-[13px] font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                    {t('fasting.percentDone').replace('{n}', percent(progressPercent))}
                  </span>
                  <span className="text-xs text-secondary">
                    {t('fasting.fastTarget')}: {hours(activeTargetHours)} {targetEndTime ? `· ${t('fasting.endsAt')}: ${endTimeStr}` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Utensils className="w-6 h-6 text-muted mb-1 stroke-1" />
                  <span className="text-sm font-extrabold text-primary">{planName(selectedProtocolId)}</span>
                  <span className="text-xs font-semibold text-secondary">{t('fasting.protocolReady')}</span>
                </>
              )}
            </div>
          </div>

          {/* Phase Details & Start/End Dates/Times (Interactive & Editable) */}
          {isEditingTime ? (
            /* Manual Start Date & Time Editor Drawer */
            <div className="w-full p-3 sm:p-3.5 bg-surface rounded-2xl border border-purple-500/40 shadow-sm animate-fade-in space-y-3 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-theme">
                <span className="font-extrabold text-primary flex items-center gap-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-purple-500" />
                  {fastingState.isActive
                    ? t('fasting.editStartTimeTitle', 'Change when the fast started')
                    : t('fasting.setStartTimeTitle', 'When did you start?')}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingTime(false)}
                  className="text-secondary hover:text-primary cursor-pointer p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Datetime input field */}
              <div className="space-y-1">
                <label className="text-[13px] font-bold text-secondary block">
                  {t('fasting.startDateTimeLabel', 'Started')}
                </label>
                <PickerInput
                  type="datetime-local"
                  value={manualStartTime}
                  onChange={(e) => setManualStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl bg-subtle focus:border-purple-500 text-primary text-xs sm:text-sm font-bold outline-none transition-all"
                />
              </div>

              {/* Quick preset chips */}
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-xs font-bold text-secondary">{t('fasting.quickOffsets', 'Started:')}</span>
                <button
                  type="button"
                  onClick={() => applyTimeOffset(0)}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  {t('form.now')}
                </button>
                <button
                  type="button"
                  onClick={() => applyTimeOffset(-1)}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  <bdi>−{hours(1)}</bdi>
                </button>
                <button
                  type="button"
                  onClick={() => applyTimeOffset(-2)}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  <bdi>−{hours(2)}</bdi>
                </button>
                <button
                  type="button"
                  onClick={() => applyTimeOffset(-4)}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  <bdi>−{hours(4)}</bdi>
                </button>
                <button
                  type="button"
                  onClick={() => applyTimeOffset(-8)}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  <bdi>−{hours(8)}</bdi>
                </button>
                <button
                  type="button"
                  onClick={setYesterdayEvening}
                  className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-subtle hover:bg-surface text-secondary hover:text-primary cursor-pointer transition-colors"
                >
                  {t('fasting.lastNight').replace('{time}', formatHourOf(20, language))}
                </button>
              </div>

              {/* Dynamic Live Recalculation Preview */}
              {isPreviewValid && (
                <div className="p-2.5 rounded-xl bg-purple-500/10 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-xs text-secondary font-bold block">
                      {t('fasting.started', 'Started')}
                    </span>
                    <span className="font-extrabold text-primary text-xs">
                      {previewStartDateStr}, {previewStartTimeStr}
                    </span>
                  </div>
                  <div className="h-6 w-[1px] bg-purple-500/30 shrink-0" />
                  <div className="min-w-0 text-right">
                    <span className="text-xs text-purple-600 dark:text-purple-400 font-bold block flex items-center justify-end gap-1">
                      <Clock className="w-3 h-3" /> {t('fasting.endsAt', 'Ends')}
                    </span>
                    <span className="font-extrabold text-purple-600 dark:text-purple-400 text-xs">
                      {previewEndDateStr}, {previewEndTimeStr}
                    </span>
                  </div>
                </div>
              )}

              {/* Save / Cancel buttons */}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1 justify-center text-xs font-bold"
                  icon={Check}
                  onClick={handleSaveManualTime}
                >
                  {fastingState.isActive
                    ? t('fasting.updateStartTime', 'Save time')
                    : t('fasting.startWithTime', 'Start from this time')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => setIsEditingTime(false)}
                >
                  {t('common.cancel', 'Cancel')}
                </Button>
              </div>
            </div>
          ) : fastingState.isActive ? (
            <div className="w-full space-y-2">
              {/* Start & End Date/Time Card with manual edit trigger */}
              <div className="p-2.5 sm:p-3 bg-surface rounded-2xl border border-theme flex items-center justify-between gap-2 text-xs transition-all">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-secondary block">
                      {t('fasting.started', 'Started')}
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenTimeEditor}
                      className="px-1.5 py-0.5 rounded-lg bg-subtle hover:bg-surface text-xs font-semibold text-secondary hover:text-primary transition-all inline-flex items-center gap-1 cursor-pointer"
                      title={t('fasting.editStartTimeTitle')}
                    >
                      <Edit2 className="w-2.5 h-2.5 text-accent" /> {t('common.edit', 'Edit')}
                    </button>
                  </div>
                  <span className="text-xs font-extrabold text-primary block truncate mt-0.5">
                    {startDateStr}, {startTimeStr}
                  </span>
                </div>
                <div className="h-6 w-[1px] bg-theme shrink-0" />
                <div className="min-w-0 text-right">
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400 block">
                    {t('fasting.endsAt', 'Ends')}
                  </span>
                  <span className="text-xs font-extrabold text-purple-600 dark:text-purple-400 block truncate mt-0.5">
                    {endDateStr}, {endTimeStr}
                  </span>
                </div>
              </div>

              {/* 2 Mini Phase Stats */}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2 bg-surface rounded-2xl border border-theme">
                  <span className="text-xs font-bold text-secondary block">
                    {t('fasting.currentPhase', 'Now')}
                  </span>
                  <span className="text-xs font-extrabold text-primary mt-0.5 block truncate">
                    {t('fasting.fastingPhase', 'Fasting')} ({hours(activeTargetHours)})
                  </span>
                </div>
                <div className="p-2 bg-surface rounded-2xl border border-theme">
                  <span className="text-xs font-bold text-secondary block">
                    {t('fasting.eatingWindowIn', 'Eating Window In')}
                  </span>
                  <span className="text-xs font-extrabold text-purple-600 dark:text-purple-400 mt-0.5 block truncate">
                    {hours(hoursRemaining)} {minutes(minutesRemaining)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-2">
              <div className="grid grid-cols-2 gap-2.5 text-center">
                <div className="p-2.5 bg-surface rounded-2xl border border-theme">
                  <span className="text-xs font-bold text-secondary block">
                    {t('fasting.currentPhase', 'Now')}
                  </span>
                  <span className="text-xs font-extrabold text-primary mt-0.5 block truncate">
                    {t('fasting.eatingPhase')} ({hours(eatingHours)})
                  </span>
                </div>
                <div className="p-2.5 bg-surface rounded-2xl border border-theme">
                  <span className="text-xs font-bold text-secondary block">
                    {t('fasting.fastTarget', 'Goal')}
                  </span>
                  <span className="text-xs font-extrabold text-primary mt-0.5 block truncate">
                    {hours(activeTargetHours)}
                  </span>
                </div>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleOpenTimeEditor}
                  className="text-xs font-semibold text-secondary hover:text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer py-0.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-accent" />
                  <span>{t('fasting.startedEarlier', 'Started earlier? Set the time')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Button Controls */}
          <div className="w-full flex items-center gap-2 pt-1">
            {fastingState.isActive ? (
              <>
                <Button
                  variant="danger"
                  size="md"
                  className="flex-1 font-bold shadow-sm"
                  icon={Square}
                  onClick={handleStop}
                >
                  {t('fasting.endFast')}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  icon={RotateCcw}
                  onClick={handleReset}
                  title={t('fasting.resetTimer')}
                />
              </>
            ) : (
              <Button
                variant="primary"
                size="md"
                className="w-full font-bold shadow-sm"
                icon={Play}
                onClick={handleStart}
              >
                {t('fasting.startFastNow')}
              </Button>
            )}
          </div>
        </div>

        {/* COLUMN 2: Statistics, Counts & History Breakdown (5 cols on desktop) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-3.5">
          
          {/* Outcome Notification Alert when a Fast Ends */}
          {endedSummary && (
            <div
              className={`w-full p-3 rounded-2xl border flex items-start justify-between gap-2.5 text-xs animate-fade-in ${
                endedSummary.status === 'completed'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : endedSummary.status === 'partial'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              <div className="flex items-start gap-2">
                {endedSummary.status === 'completed' ? (
                  <Trophy className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                ) : endedSummary.status === 'partial' ? (
                  <Clock className="w-4 h-4 mt-0.5 text-amber-500 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 mt-0.5 text-rose-500 shrink-0" />
                )}
                <div>
                  <span className="font-extrabold block text-xs">
                    {endedSummary.status === 'completed'
                      ? t('fasting.completedIFAchieved')
                      : endedSummary.status === 'partial'
                      ? t('fasting.partialFastLogged')
                      : t('fasting.earlyEndedLogged')}
                  </span>
                  <p className="mt-0.5 text-[13px] opacity-90 leading-tight">
                    {t('fasting.fastedFor').replace('{time}', hours(endedSummary.actualHours)).replace('{percent}', percent(endedSummary.percentCompleted)).replace('{goal}', hours(activeTargetHours))}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEndedSummary(null)}
                className="text-secondary hover:text-primary cursor-pointer p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* A timer left running makes the total wrong; ask before changing it. */}
          {longFasts.map((fast) => (
            <div key={fast.id} className="w-full p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2.5">
              <p className="flex-1 basis-48 text-[13px] text-primary">
                {t('fasting.longFast')
                  .replace('{start}', showDay(new Date(fast.startTime)))
                  .replace('{end}', showDay(new Date(fast.endTime)))
                  .replace('{time}', hours(fast.actualHours))}
              </p>
              <Button variant="secondary" size="sm" onClick={() => openRealEnd(fast)}>{t('fasting.setRealEnd')}</Button>
            </div>
          ))}

          {/* 4-Stat 2x2 Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {/* 1. Completed IF (80%+ target) */}
            <div className="p-3 rounded-2xl bg-emerald-500/10 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300">
                  {t('fasting.completedIF')}
                </span>
                <Trophy className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-extrabold text-primary my-1">
                {num(fastingStats.completedCount)}
              </div>
              <span className="text-xs text-emerald-800 dark:text-emerald-300 font-bold">
                {t('fasting.target80')}
              </span>
            </div>

            {/* 2. Partial Fast (20% – 80% target) */}
            <div className="p-3 rounded-2xl bg-amber-500/10 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-950 dark:text-amber-300">
                  {t('fasting.partialFast')}
                </span>
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-2xl font-extrabold text-primary my-1">
                {num(fastingStats.partialCount)}
              </div>
              <span className="text-xs text-amber-900 dark:text-amber-300 font-bold">
                {t('fasting.target20to80')}
              </span>
            </div>

            {/* 3. Early Ended (< 20% target) */}
            <div className="p-3 rounded-2xl bg-rose-500/10 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-rose-950 dark:text-rose-300">
                  {t('fasting.earlyEnded')}
                </span>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="text-2xl font-extrabold text-primary my-1">
                {num(fastingStats.earlyEndedCount)}
              </div>
              <span className="text-xs text-rose-900 dark:text-rose-300 font-bold">
                {t('fasting.targetLess20')}
              </span>
            </div>

            {/* 4. IF Streak */}
            <div className="p-3 rounded-2xl bg-[#4B3FD1]/10 border border-[#4B3FD1]/25 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#2B2380] dark:text-[#C9C2FB]">
                  {t('fasting.ifStreak')}
                </span>
                <Flame className="w-3.5 h-3.5 text-[#4B3FD1] dark:text-[#C9C2FB]" />
              </div>
              <div className="text-2xl font-extrabold text-primary my-1">
                {num(fastingStats.streak)} <span className="text-xs font-semibold text-secondary">{t('fasting.days')}</span>
              </div>
              <span className="text-xs text-[#4B3FD1] dark:text-[#C9C2FB] font-bold">
                {t('fasting.totalHoursFasted').replace('{n}', hours(fastingStats.totalHoursFasted))}
              </span>
            </div>
          </div>

          {/* Adherence & Success Rate Bar */}
          <div className="p-3 bg-subtle/70 rounded-2xl space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-secondary flex items-center gap-1.5">
                <BarChart2 className="w-3.5 h-3.5 text-primary" /> {t('fasting.fastingAdherence')}
              </span>
              <span className="font-extrabold text-primary">
                {percent(completedRate)}
              </span>
            </div>
            
            {/* Visual Multi-Segment Bar */}
            <div className="w-full h-2.5 bg-subtle rounded-full overflow-hidden flex">
              {totalAttempted > 0 ? (
                <>
                  <div
                    style={{ width: `${(fastingStats.completedCount / totalAttempted) * 100}%` }}
                    className="bg-emerald-500 h-full transition-all duration-300"
                    title={`${t('fasting.completedIF')}: ${num(fastingStats.completedCount)}`}
                  />
                  <div
                    style={{ width: `${(fastingStats.partialCount / totalAttempted) * 100}%` }}
                    className="bg-amber-500 h-full transition-all duration-300"
                    title={`${t('fasting.partialFast')}: ${num(fastingStats.partialCount)}`}
                  />
                  <div
                    style={{ width: `${(fastingStats.earlyEndedCount / totalAttempted) * 100}%` }}
                    className="bg-rose-500 h-full transition-all duration-300"
                    title={`${t('fasting.earlyEnded')}: ${num(fastingStats.earlyEndedCount)}`}
                  />
                </>
              ) : (
                <div className="w-full bg-subtle h-full" />
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-secondary font-medium pt-0.5">
              <span>{t('fasting.totalSessions')}: <strong className="text-primary">{num(totalAttempted)}</strong></span>
              <span>{t('fasting.totalHours')}: <strong className="text-primary">{hours(fastingStats.totalHoursFasted)}</strong></span>
            </div>
          </div>

          {/* Manual Adjustments Drawer (when gear icon is clicked) */}
          {showSettings && (
            <div className="p-3 bg-subtle rounded-2xl animate-fade-in space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-1 border-b border-theme">
                <span className="font-bold text-primary flex items-center gap-1">
                  <Settings2 className="w-3.5 h-3.5 text-secondary" /> {t('fasting.manualAdjustments')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="text-secondary hover:text-primary cursor-pointer p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {/* Adjust Completed */}
                <div className="flex items-center justify-between">
                  <span className="text-secondary font-medium">{t('fasting.completedIF')}:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('completed', -1)}
                      disabled={fastingStats.completedCount <= 0}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-7 text-center font-bold text-primary">{num(fastingStats.completedCount)}</span>
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('completed', 1)}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Adjust Partial */}
                <div className="flex items-center justify-between">
                  <span className="text-secondary font-medium">{t('fasting.partialFast')}:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('partial', -1)}
                      disabled={fastingStats.partialCount <= 0}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-7 text-center font-bold text-primary">{num(fastingStats.partialCount)}</span>
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('partial', 1)}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Adjust Early Ended */}
                <div className="flex items-center justify-between">
                  <span className="text-secondary font-medium">{t('fasting.earlyEnded')}:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('early_ended', -1)}
                      disabled={fastingStats.earlyEndedCount <= 0}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-7 text-center font-bold text-primary">{num(fastingStats.earlyEndedCount)}</span>
                    <button
                      type="button"
                      onClick={() => adjustFastingCount('early_ended', 1)}
                      className="p-1 rounded bg-surface hover:bg-subtle text-secondary hover:text-primary cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
      {realEndDialog}
    </Card>
  );
};

export default FastingTimer;
