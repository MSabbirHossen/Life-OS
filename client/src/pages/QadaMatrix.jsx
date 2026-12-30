import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, LabelAction, More, NumberField, Summary } from '../components/FormKit';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import {
  Compass,
  Plus,
  Minus,
  Edit2,
  Clock,
  Calculator,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Star,
} from 'lucide-react';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyUpdated, notifyError, showSuccessToast, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { toggle } from '../config/moods';
import { DateInput } from '../components/DateInput';
import { getFormattedDate } from '../utils/dateHelpers';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { prayerName } from '../utils/prayerTimes';

const ALL_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Witr'];

// 'Asr' in the reader's language. Witr has no time of its own.
const nameOf = (prayer, t) => (prayer === 'Witr' ? t('form.witr') : prayerName(prayer.toLowerCase(), t));

const PERIODS = { m3: 3, m6: 6, y1: 12, y2: 24, y3: 36, y5: 60, y10: 120 };

const PRAYER_META = {
  Fajr: { icon: Sunrise },
  Dhuhr: { icon: Sun },
  Asr: { icon: Clock },
  Maghrib: { icon: Sunset },
  Isha: { icon: Moon },
  Witr: { icon: Star },
};

export const QadaMatrix = () => {
  const { t, num, percent } = useLanguage();
  const { user } = useAuth();

  const [qadaData, setQadaData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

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

  const fetchQadaData = useCallback(async () => {
    try {
      const { data } = await api.get('/islamic/qada');
      setQadaData(data || []);
      setLoadError(false);
    } catch (err) {
      console.error('Failed to fetch Qada data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQadaData();
  }, [fetchQadaData]);
  useSyncRefresh(fetchQadaData);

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
      notifyGuestAction();
      return;
    }

    try {
      await api.post('/islamic/qada', {
        prayerName,
        incrementCompleted: increment,
      });
      if (increment > 0) {
        showSuccessToast(t('toast.qadaDone'), nameOf(prayerName, t));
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
      notifyGuestAction();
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
      notifyError(err, t('toast.saveFailed'));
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
            return { ...item, totalOwed: (item.totalOwed || 0) + netDays };
          }
          return item;
        })
      );
      setIsCalculatorOpen(false);
      notifyGuestAction();
      return;
    }

    try {
      await api.post('/islamic/qada', {
        prayers: calcSelectedPrayers,
        addOwed: netDays,
      });
      setIsCalculatorOpen(false);
      notifyUpdated('Qada total');
      fetchQadaData();
    } catch (err) {
      console.error('Failed to apply Qada calculator', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  // Aggregated stats
  const totalOwedAll = qadaData.reduce((sum, item) => sum + (item.totalOwed || 0), 0);
  const totalCompletedAll = qadaData.reduce((sum, item) => sum + (item.totalCompleted || 0), 0);
  const totalRemainingAll = Math.max(0, totalOwedAll - totalCompletedAll);
  const overallProgressPercent = totalOwedAll > 0 ? Math.round((totalCompletedAll / totalOwedAll) * 100) : 100;

  const calcDays = calculateDays(calcStartDate, calcEndDate);
  const calcMissed = Math.max(0, calcDays - Number(calcExcusedDays || 0));

  if (loading) {
    return <LoadingScreen fullScreen={false} />;
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <BentoHeader
        title={t('subnav.qada', 'Qada')}
        actions={
          <button
            type="button"
            onClick={() => {
              setCalcStartDate('');
              setCalcEndDate('');
              setCalcExcusedDays(0);
              setCalcSelectedPrayers(ALL_PRAYERS);
              setIsCalculatorOpen(true);
            }}
            className={`${pill.base} ${pill.primary} rounded-full`}
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
            {t('deen.calculator', 'Qada calculator')}
          </button>
        }
      />

      {loadError && <LoadErrorNotice onRetry={fetchQadaData} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
              ? t('deen.qadaPercent', '{p}% cleared').replace('{p}', percent(overallProgressPercent))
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
                  {t('qada.missedPrayers')}
                </h2>
                
              </div>
              <p className="text-xs text-secondary">
                {t('qada.missedPrayersHint')}
              </p>
            </div>
          </div>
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
            const share =
              record.totalOwed > 0
                ? Math.min(100, Math.round((record.totalCompleted / record.totalOwed) * 100))
                : 100;
            const isCompleted = record.totalOwed > 0 && remaining === 0;

            const prayerCfg = PRAYER_META[prayer] || { icon: Clock };
            const PrayerIcon = prayerCfg.icon;

            return (
              <Card
                key={prayer}
                hover
                title={nameOf(prayer, t)}
                subtitle={t(`qada.about.${prayer}`)}
                icon={PrayerIcon}
                badge={
                  <div className="flex items-center gap-1.5">
                    {prayer === 'Witr' && (
                      <Badge variant="purple" size="xs">{t('qada.wajib')}</Badge>
                    )}
                    <Badge
                      variant={
                        record.totalOwed === 0
                          ? 'neutral'
                          : isCompleted
                          ? 'success'
                          : share > 50
                          ? 'info'
                          : 'warning'
                      }
                      size="xs"
                    >
                      {record.totalOwed === 0 ? t('qada.noneOwed') : isCompleted ? t('qada.allMadeUp') : t('qada.shareDone').replace('{n}', percent(share))}
                    </Badge>
                  </div>
                }
                className="overflow-hidden"
              >
                {/* 3 Metric Badges: Owed, Made Up, Remaining */}
                <div className="grid grid-cols-3 gap-1.5 my-0.5 text-center">
                  <div className="bg-subtle rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-secondary truncate">
                      {t('qada.owed')}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-primary mt-0.5 truncate">
                      {num(record.totalOwed)}
                    </span>
                  </div>

                  <div className="bg-emerald-500/15 rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-300 truncate">
                      {t('qada.madeUp')}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-300 mt-0.5 truncate">
                      {num(record.totalCompleted)}
                    </span>
                  </div>

                  <div className="bg-rose-500/15 rounded-xl p-1.5 flex flex-col justify-center min-w-0">
                    <span className="text-xs font-extrabold text-rose-950 dark:text-rose-300 truncate">
                      {t('qada.left')}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-rose-950 dark:text-rose-300 mt-0.5 truncate">
                      {num(remaining)}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                {record.totalOwed > 0 && (
                <div className="mt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-xs font-semibold text-secondary">{t('qada.progress')}</span>
                    <span className="text-xs font-bold text-primary">{percent(share)}</span>
                  </div>
                  <div className="h-1.5 bg-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--color-success)] rounded-full transition-all duration-300"
                      style={{ width: `${share}%` }}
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
                      title={t('qada.removeOne')}
                      aria-label={t('qada.removeOne')}
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep(prayer, 1)}
                      className="h-9 px-4 rounded-full bg-emerald-500/15 text-emerald-950 dark:text-emerald-300 hover:bg-emerald-500/25 transition-all text-xs font-extrabold flex items-center gap-1 cursor-pointer active:scale-95"
                      title={t('qada.addOne')}
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>{t('qada.addOne')}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(record)}
                    className="icon-btn"
                    title={`${t('common.edit')}: ${nameOf(prayer, t)}`}
                    aria-label={`${t('common.edit')}: ${nameOf(prayer, t)}`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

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
            <Summary tone="teal" label={t('form.missedPerPrayer')} value={num(calcMissed)} note={`${t('form.missedTotal')}: ${num(calcMissed * calcSelectedPrayers.length)} · ${t('form.addsToTotal')}`} />
          ) : (
            <p className="p-4 rounded-[20px] bg-subtle text-sm text-secondary">{t('qada.selectDatesPrompt')}</p>
          )}

          <ModalFooter disabled={calcMissed <= 0 || calcSelectedPrayers.length === 0} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default QadaMatrix;
