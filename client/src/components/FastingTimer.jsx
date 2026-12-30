import React, { useState, useEffect } from 'react';
import { Big, Meta, Tile } from './Bento';
import { pill } from './bentoStyles';
import { Button } from './Button';
import tokenStore from '../utils/authToken';
import { useLanguage } from '../context/LanguageContext';
import { Check, Clock, Minus, Play, Plus, RotateCcw, Settings2, Square, X } from 'lucide-react';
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
import { Choices, Field, LabelAction, NumberField, Summary } from './FormKit';
import { PickerInput } from './LocalInputs';

// Progress around a circle, with `children` in the middle.
const Ring = ({ size, value, children }) => {
  const width = Math.round(size / 13);
  const radius = (size - width) / 2;
  const around = 2 * Math.PI * radius;
  const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: 'none' };
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle {...circle} stroke="var(--color-bg-subtle)" />
        {value > 0 && (
          <circle {...circle} stroke="var(--color-accent)" strokeLinecap="round" strokeDasharray={around} strokeDashoffset={around * (1 - value)} className="transition-[stroke-dashoffset] duration-500" />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
};

export const FastingTimer = ({
  compact = false,
  className = '',
  ...blur // of the tile on Today: blurred, onToggleBlur, blurLabel
}) => {
  const { t, language, num, percent, digits } = useLanguage();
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
    ? Math.min(72, Math.max(1, Number(customHours) || 16))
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
        ? Math.min(72, Math.max(1, Number(customHours) || 16))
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

  // While a fast is running, its goal changes with it.
  const changeCustomHours = async (typed) => {
    setCustomHours(typed);
    const target = Number(typed);
    if (!(target >= 1 && target <= 72) || !fastingState.isActive) return;
    const updatedState = { ...fastingState, protocolId: 'custom', targetHours: target };
    setFastingState(updatedState);
    await updateFastingState(updatedState);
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

  const targetEndTime = fastingState.isActive && fastingState.startTime
    ? new Date(new Date(fastingState.startTime).getTime() + activeTargetHours * 3600 * 1000)
    : null;

  const startDateObj = fastingState.isActive && fastingState.startTime ? new Date(fastingState.startTime) : null;

  // Dynamic preview dates for manual editor
  const previewStartDateObj = manualStartTime ? new Date(manualStartTime) : null;
  const isPreviewValid = Boolean(previewStartDateObj) && previewStartDateObj.getTime() <= Date.now();
  const previewTargetEndTime = isPreviewValid
    ? new Date(previewStartDateObj.getTime() + activeTargetHours * 3600 * 1000)
    : null;

  const totalAttempted =
    fastingStats.completedCount + fastingStats.partialCount + fastingStats.earlyEndedCount;
  const completedRate =
    totalAttempted > 0 ? Math.round((fastingStats.completedCount / totalAttempted) * 100) : 0;

  const isOn = fastingState.isActive;
  const at = (date) => `${showDay(date)}, ${formatTime(date, language)}`;
  const timeLeft = t('fasting.toEatingWindow').replace('{time}', `${hours(hoursRemaining)} ${minutes(minutesRemaining)}`);
  const planLine = t('fasting.planLine').replace('{fast}', hours(activeTargetHours)).replace('{eat}', hours(eatingHours));
  const mainButton = (
    <button type="button" onClick={isOn ? handleStop : handleStart} className={`${pill.base} ${pill.primary} flex-1`}>
      {isOn ? <Square className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
      {t(isOn ? 'fasting.endFast' : 'fasting.startFast')}
    </button>
  );

  if (compact) {
    return (
      <Tile title={t('fasting.title')} link="/calories" linkLabel={t('today.open', 'Open')} className={className} {...blur}>
        <div className="flex items-center gap-4">
          <Ring size={104} value={isOn ? progressPercent / 100 : 0}>
            <span className="font-heading text-lg font-extrabold">{isOn ? percent(progressPercent) : planName(selectedProtocolId)}</span>
          </Ring>
          <div className="min-w-0 flex flex-col gap-1">
            <p className="m-0 font-heading text-xl font-bold leading-snug">{isOn ? timeLeft : t('fasting.protocolReady')}</p>
            <Meta className="text-muted">{isOn ? `${t('fasting.endsAt')}: ${at(targetEndTime)}` : planLine}</Meta>
            {fastingStats.streak > 0 && <Meta className="text-muted">{t('today.streakLine').replace('{n}', num(fastingStats.streak))}</Meta>}
          </div>
        </div>
        <div className="mt-auto flex">{mainButton}</div>
        {realEndDialog}
      </Tile>
    );
  }

  const outcomes = [
    { id: 'completed', label: t('fasting.completedIF'), hint: t('fasting.target80'), count: fastingStats.completedCount, color: 'var(--color-success)' },
    { id: 'partial', label: t('fasting.partialFast'), hint: t('fasting.target20to80'), count: fastingStats.partialCount, color: 'var(--color-warning)' },
    { id: 'early_ended', label: t('fasting.earlyEnded'), hint: t('fasting.targetLess20'), count: fastingStats.earlyEndedCount, color: 'var(--color-danger)' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
      <Tile title={t('fasting.title')}>
        <Choices
          as="strip"
          value={selectedProtocolId}
          onChange={handleProtocolChange}
          options={FASTING_PROTOCOLS.map(({ id }) => ({ value: id, label: planName(id) }))}
        />
        {selectedProtocolId === 'custom' && (
          <NumberField
            label={t('fasting.customTargetHours')}
            unit={t('fasting.hoursUnit')}
            min={1}
            max={72}
            step={1}
            stepBy={1}
            value={customHours}
            onChange={changeCustomHours}
          />
        )}

        <div className="flex justify-center">
          <Ring size={184} value={isOn ? progressPercent / 100 : 0}>
            {isOn ? (
              <>
                <span className="font-heading text-[1.75rem] leading-none font-extrabold tabular-nums">
                  {digits([hoursElapsed, minutesElapsed, secondsElapsed].map((n) => String(n).padStart(2, '0')).join(':'))}
                </span>
                <Meta className="mt-1.5 text-muted">{t('fasting.percentDone').replace('{n}', percent(progressPercent))}</Meta>
              </>
            ) : (
              <>
                <span className="font-heading text-2xl font-extrabold">{planName(selectedProtocolId)}</span>
                <Meta className="text-muted">{t('fasting.protocolReady')}</Meta>
              </>
            )}
          </Ring>
        </div>

        <p className="m-0 text-center font-heading text-lg font-bold leading-snug">{isOn ? timeLeft : planLine}</p>

        {isOn && startDateObj ? (
          <dl className="m-0 grid grid-cols-2 gap-2.5">
            {[
              ['fasting.started', startDateObj],
              ['fasting.endsAt', targetEndTime],
            ].map(([label, date]) => (
              <div key={label} className="p-3.5 rounded-lg bg-subtle min-w-0">
                <dt className="text-sm text-muted">{t(label)}</dt>
                <dd className="m-0 text-base font-bold">{at(date)}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-auto flex flex-col gap-1">
          <div className="flex gap-2">
            {mainButton}
            {isOn && (
              <button type="button" onClick={handleReset} className={`${pill.base} ${pill.subtle} w-11 px-0`} title={t('fasting.resetTimer')} aria-label={t('fasting.resetTimer')}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <Button variant="ghost" onClick={handleOpenTimeEditor}>{t(isOn ? 'fasting.editStartTimeTitle' : 'fasting.startedEarlier')}</Button>
        </div>
      </Tile>

      <Tile
        title={t('fasting.fastingAdherence')}
        action={{ icon: showSettings ? Check : Settings2, label: t(showSettings ? 'adhkar.done' : 'common.edit'), onClick: () => setShowSettings(!showSettings) }}
      >
        {endedSummary && (
          <div
            role="status"
            className={`p-3.5 rounded-lg flex items-start gap-3 ${
              endedSummary.status === 'completed' ? 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]' : 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]'
            }`}
          >
            <div className="min-w-0 flex-1 text-sm">
              <strong className="block">
                {t({ completed: 'fasting.completedIFAchieved', partial: 'fasting.partialFastLogged' }[endedSummary.status] || 'fasting.earlyEndedLogged')}
              </strong>
              {t('fasting.fastedFor')
                .replace('{time}', hours(endedSummary.actualHours))
                .replace('{percent}', percent(endedSummary.percentCompleted))
                .replace('{goal}', hours(activeTargetHours))}
            </div>
            <button type="button" onClick={() => setEndedSummary(null)} className="icon-btn !text-inherit" aria-label={t('common.close')}>
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* A timer left running makes the total wrong; ask before changing it. */}
        {longFasts.map((fast) => (
          <div key={fast.id} className="p-3.5 rounded-lg bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)] flex flex-wrap items-center justify-between gap-2.5">
            <p className="m-0 flex-1 basis-48 text-sm">
              {t('fasting.longFast')
                .replace('{start}', showDay(new Date(fast.startTime)))
                .replace('{end}', showDay(new Date(fast.endTime)))
                .replace('{time}', hours(fast.actualHours))}
            </p>
            <Button variant="secondary" size="sm" onClick={() => openRealEnd(fast)}>{t('fasting.setRealEnd')}</Button>
          </div>
        ))}

        <Big>{totalAttempted > 0 ? percent(completedRate) : '—'}</Big>
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-subtle" aria-hidden="true">
          {totalAttempted > 0 && outcomes.map((o) => <div key={o.id} style={{ width: `${(o.count / totalAttempted) * 100}%`, background: o.color }} />)}
        </div>

        <ul className="m-0 p-0 list-none flex flex-col gap-1">
          {outcomes.map((o) => (
            <li key={o.id} className="min-h-12 flex items-center gap-3">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: o.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{o.label}</span>
                <span className="block text-[13px] text-muted">{o.hint}</span>
              </span>
              {showSettings && (
                <button type="button" onClick={() => adjustFastingCount(o.id, -1)} disabled={o.count <= 0} className="icon-btn bg-subtle disabled:opacity-40" aria-label={t('form.decrease').replace('{x}', o.label)}>
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <span className="min-w-8 text-center font-heading text-xl font-extrabold tabular-nums">{num(o.count)}</span>
              {showSettings && (
                <button type="button" onClick={() => adjustFastingCount(o.id, 1)} className="icon-btn bg-subtle" aria-label={t('form.increase').replace('{x}', o.label)}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>

        <dl className="m-0 mt-auto grid grid-cols-2 gap-2.5">
          {[
            [t('fasting.ifStreak'), num(fastingStats.streak)],
            [t('fasting.totalHours'), num(fastingStats.totalHoursFasted)],
          ].map(([label, value]) => (
            <div key={label} className="p-3.5 rounded-lg bg-subtle">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="m-0 font-heading text-xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      </Tile>

      <Modal
        isOpen={isEditingTime}
        onClose={() => setIsEditingTime(false)}
        title={t(isOn ? 'fasting.editStartTimeTitle' : 'fasting.setStartTimeTitle')}
        icon={Clock}
        size="sm"
      >
        <ModalForm onSubmit={handleSaveManualTime}>
          <Field label={t('fasting.startDateTimeLabel')} hint={isPreviewValid ? undefined : t('fasting.startInvalid')}>
            <PickerInput type="datetime-local" value={manualStartTime} onChange={(e) => setManualStartTime(e.target.value)} className="input-base" />
          </Field>
          <Choices
            value={null}
            onChange={(offset) => (offset === 'night' ? setYesterdayEvening() : applyTimeOffset(offset))}
            options={[
              { value: 0, label: t('form.now') },
              ...[1, 2, 4, 8].map((n) => ({ value: -n, label: <bdi>−{hours(n)}</bdi> })),
              { value: 'night', label: t('fasting.lastNight').replace('{time}', formatHourOf(20, language)) },
            ]}
          />
          {isPreviewValid && <Summary label={t('fasting.endsAt')} value={at(previewTargetEndTime)} />}
          <ModalFooter submitLabel={t(isOn ? 'fasting.updateStartTime' : 'fasting.startWithTime')} disabled={!isPreviewValid} />
        </ModalForm>
      </Modal>
      {realEndDialog}
    </div>
  );
};

export default FastingTimer;
