import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatDuration } from '../utils/hijri';
import { ChartLegend } from '../components/ChartLegend';
import { Card } from '../components/Card';
import { LogHeader, LogList, LogRow } from '../components/Log';
import { ShowMore } from '../components/ShowMore';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, More, NumberField, SuggestField, Summary } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { DateInput } from '../components/DateInput';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { PREFERENCES_APPLIED, notePreference } from '../utils/preferences';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { useNewEntry } from '../hooks/useNewEntry';
import { recentOf } from '../utils/startingValues';
import { RepeatStrip } from '../components/RepeatStrip';
import { exerciseNamed, searchExercises } from '../utils/search';
import { calculateWorkoutCalories, setsMinutes } from '../utils/workoutCalories';
import { QUICK_EXERCISES } from '../config/quickExercises';
import { ExerciseDetails, ExerciseThumb } from '../components/ExerciseInfo';
import { englishName, exerciseWords } from '../i18n/names';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import {
  Dumbbell,
  Plus,
  Activity,
  Scale,
  LineChart as LineChartIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';

const TARGET_TYPES = ['Muscle', 'Cardio', 'Flexibility', 'Sports'];

// Metric Configuration with Colors, Units, and Icons
const METRIC_CONFIG = {
  weight: { key: 'weight', color: '#6366F1', metric: 'kg', imperial: 'lb' },
  waist: { key: 'waist', color: '#10B981', metric: 'cm', imperial: 'in' },
  height: { key: 'height', color: '#06B6D4', metric: 'cm', imperial: 'in' },
  bodyFat: { key: 'bodyFat', color: '#F59E0B', metric: 'percent', imperial: 'percent' },
  chest: { key: 'chest', color: '#EC4899', metric: 'cm', imperial: 'in' },
  arms: { key: 'arms', color: '#8B5CF6', metric: 'cm', imperial: 'in' },
  shoulders: { key: 'shoulders', color: '#3B82F6', metric: 'cm', imperial: 'in' },
  hips: { key: 'hips', color: '#14B8A6', metric: 'cm', imperial: 'in' },
  thighs: { key: 'thighs', color: '#F97316', metric: 'cm', imperial: 'in' },
  calves: { key: 'calves', color: '#84CC16', metric: 'cm', imperial: 'in' },
  neck: { key: 'neck', color: '#A855F7', metric: 'cm', imperial: 'in' },
};

// Unit Conversion Constants & Helpers
const KG_TO_LBS = 2.20462;
const CM_TO_IN = 0.393701;
const IN_TO_CM = 2.54;

const kgToLbs = (kg) => (kg !== undefined && kg !== null && kg !== '' ? Number((Number(kg) * KG_TO_LBS).toFixed(1)) : '');
const lbsToKg = (lbs) => (lbs !== undefined && lbs !== null && lbs !== '' ? Number((Number(lbs) / KG_TO_LBS).toFixed(2)) : '');
const cmToIn = (cm) => (cm !== undefined && cm !== null && cm !== '' ? Number((Number(cm) * CM_TO_IN).toFixed(1)) : '');
const inToCm = (inches) => (inches !== undefined && inches !== null && inches !== '' ? Number((Number(inches) * IN_TO_CM).toFixed(1)) : '');

// What a measurement can hold besides weight and body fat: field, label key.
const MEASURES = [
  ['waistCm', 'waist'],
  ['chestCm', 'chest'],
  ['armCm', 'arms'],
  ['shouldersCm', 'shoulders'],
  ['hipsCm', 'hips'],
  ['thighsCm', 'thighs'],
  ['calvesCm', 'calves'],
  ['neckCm', 'neck'],
  ['heightCm', 'height'],
];

export const FitnessTracker = ({ selectedDate }) => {
  const { t, language, num, qty, name } = useLanguage();
  const { user } = useAuth();
  const currentDate = selectedDate || getFormattedDate();


  const [workouts, setWorkouts] = useState([]);
  const [bodyMetrics, setBodyMetrics] = useState([]);
  const [loading, setLoading] = useState(true);

  // Unit System State ('metric' = kg, cm | 'imperial' = lbs, in)
  const [unitSystem, setUnitSystem] = useState(
    () => localStorage.getItem('lifeos_fitness_unit_system') || 'metric'
  );
  const [metricCount, setMetricCount] = useState(5);
  const inWeight = (kg) => (unitSystem === 'metric' ? qty(kg, 'kg') : qty(kgToLbs(kg), 'lb'));
  const inLength = (cm) => (unitSystem === 'metric' ? qty(cm, 'cm') : qty(cmToIn(cm), 'in'));

  // Chosen on another device.
  useEffect(() => {
    const reload = () => setUnitSystem(localStorage.getItem('lifeos_fitness_unit_system') || 'metric');
    window.addEventListener(PREFERENCES_APPLIED, reload);
    return () => window.removeEventListener(PREFERENCES_APPLIED, reload);
  }, []);

  const handleUnitSystemChange = (newUnit) => {
    setUnitSystem(newUnit);
    try {
      localStorage.setItem('lifeos_fitness_unit_system', newUnit);
      notePreference('units');
    } catch (e) {
      console.error(e);
    }
  };

  // Selected graph metric filter ('all' = all active metrics at once, or specific key)
  const [selectedGraphMetric, setSelectedGraphMetric] = useState('all');

  // Modals
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState(false);
  const [isMetricModalOpen, setIsMetricModalOpen] = useState(false);
  const [editingWorkoutId, setEditingWorkoutId] = useState(null);
  const [editingMetricId, setEditingMetricId] = useState(null);

  // Workout Form State
  const [wDate, setWDate] = useState(currentDate);
  const [wName, setWName] = useState('');
  const [wTrackingType, setWTrackingType] = useState('sets_reps'); // 'sets_reps' | 'duration'
  const [wSets, setWSets] = useState('');
  const [wReps, setWReps] = useState('');
  const [wWeight, setWWeight] = useState('');
  const [wDuration, setWDuration] = useState('');
  const [wCalories, setWCalories] = useState('');
  const [wTarget, setWTarget] = useState('Muscle');
  const [wNotes, setWNotes] = useState('');

  // Workout Autocomplete Suggestions
  const [selectedWorkoutType, setSelectedWorkoutType] = useState(null);
  const [wSuggestions, setWSuggestions] = useState([]);
  const [showWSuggestions, setShowWSuggestions] = useState(false);
  const [searchingSuggestions, setSearchingSuggestions] = useState(false);

  // Metric Form State (placeholders instead of default values)
  const [mDate, setMDate] = useState(currentDate);
  const [mWeight, setMWeight] = useState('');
  const [mHeight, setMHeight] = useState('');
  const [mWaist, setMWaist] = useState('');
  const [mBodyFat, setMBodyFat] = useState('');
  const [mChest, setMChest] = useState('');
  const [mArm, setMArm] = useState('');
  const [mShoulders, setMShoulders] = useState('');
  const [mHips, setMHips] = useState('');
  const [mThighs, setMThighs] = useState('');
  const [mCalves, setMCalves] = useState('');
  const [mNeck, setMNeck] = useState('');
  const [mNotes, setMNotes] = useState('');

  const [targetWeight, setTargetWeight] = useState(null); // kg, from Settings or the planner
  const [savedHeight, setSavedHeight] = useState(null); // cm
  const [loadError, setLoadError] = useState(false);
  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [workoutsRes, metricsRes, bodyRes] = await Promise.all([
        api.get(`/workouts?date=${currentDate}`),
        api.get('/body-metrics'),
        // Older servers do not have this one.
        api.get('/body').catch(() => ({ data: null })),
      ]);
      setWorkouts(workoutsRes.data || []);
      setLoadError(false);
      setBodyMetrics(metricsRes.data || []);
      setTargetWeight(bodyRes.data?.targetWeightKg || null);
      setSavedHeight(bodyRes.data?.heightCm || null);
    } catch (err) {
      console.error('Failed to fetch fitness data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);
  useSyncRefresh(() => fetchData(false), currentDate);

  // Latest user weight for calorie estimation (defaults to 70kg)
  const latestUserWeight = useMemo(() => {
    const found = bodyMetrics.slice().reverse().find((m) => m.weightKg && m.weightKg > 0);
    return found ? found.weightKg : 70;
  }, [bodyMetrics]);

  const estimatedCalories = useMemo(
    () => calculateWorkoutCalories({
      met: selectedWorkoutType?.met, target: wTarget, trackingType: wTrackingType, weightKg: latestUserWeight,
      durationMinutes: wDuration, sets: wSets, reps: wReps,
    }),
    [wTrackingType, wDuration, selectedWorkoutType, wTarget, wSets, wReps, latestUserWeight]
  );
  const setsTime = wTrackingType === 'sets_reps' ? Math.round(setsMinutes(Number(wSets) || 0, Number(wReps) || 0)) : 0;

  // Live BMI & Weight Status Calculation
  const liveBmi = useMemo(() => {
    // A height saved before still counts when the field is left empty.
    const height = mHeight || (savedHeight && (unitSystem === 'metric' ? savedHeight : cmToIn(savedHeight)));
    if (!mWeight || !height) return null;
    const w = parseFloat(mWeight);
    const h = parseFloat(height);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return null;
    const weightKg = unitSystem === 'metric' ? w : w * 0.453592;
    const heightM = unitSystem === 'metric' ? h / 100 : (h * 2.54) / 100;
    if (heightM <= 0) return null;
    const bmiVal = weightKg / (heightM * heightM);
    if (isNaN(bmiVal) || !isFinite(bmiVal)) return null;
    const kind = bmiVal < 18.5 ? 'under' : bmiVal < 25 ? 'normal' : bmiVal < 30 ? 'over' : 'obese';
    return { bmi: Number(bmiVal.toFixed(1)), kind };
  }, [mWeight, mHeight, savedHeight, unitSystem]);

  // Autocomplete Workout Types Search
  useEffect(() => {
    if (!wName.trim() || wName.length < 2 || selectedWorkoutType) {
      setWSuggestions([]);
      setShowWSuggestions(false);
      return;
    }

    let stale = false;
    setSearchingSuggestions(true);
    const timer = setTimeout(async () => {
      try {
        const found = await searchExercises(wName, user);
        if (stale) return;
        setWSuggestions(found);
        setShowWSuggestions(true);
      } catch (err) {
        console.error('Failed workout search', err);
      } finally {
        if (!stale) setSearchingSuggestions(false);
      }
    }, 150);

    return () => {
      stale = true;
      clearTimeout(timer);
      setSearchingSuggestions(false);
    };
  }, [wName, selectedWorkoutType, user]);

  const handleSelectWorkoutType = (wt) => {
    setSelectedWorkoutType(wt);
    setWName(name(wt.name));
    const target = wt.target || 'Muscle';
    setWTarget(target);
    const trackingType = wt.trackingType || (target === 'Cardio' || target === 'Sports' || target === 'Flexibility' ? 'duration' : 'sets_reps');
    setWTrackingType(trackingType);


    if (trackingType === 'duration') {
      const dur = wt.defaultDuration || 30;
      setWDuration(dur);
      setWSets('');
      setWReps('');
      setWWeight('');
    } else {
      const sets = wt.defaultSets !== undefined && wt.defaultSets !== null ? wt.defaultSets : 3;
      const reps = wt.defaultReps !== undefined && wt.defaultReps !== null ? wt.defaultReps : 10;
      const weight = wt.defaultWeight !== undefined && wt.defaultWeight !== null && wt.defaultWeight !== 0 ? wt.defaultWeight : '';
      setWSets(sets);
      setWReps(reps);
      setWWeight(weight);
      setWDuration('');
    }

    setShowWSuggestions(false);
  };

  // Workouts of the last month, to log one again.
  const [recentWorkouts, setRecentWorkouts] = useState([]);
  const loadRecentWorkouts = async () => {
    if (!user) return;
    const from = getFormattedDate(new Date(Date.now() - 30 * 86400000));
    try {
      const { data } = await api.get(`/workouts?from=${from}&to=${getFormattedDate()}`);
      setRecentWorkouts(recentOf(Array.isArray(data) ? data : [], (w) => w.name));
    } catch (err) {
      console.error('Failed to load recent workouts', err); // The form works without them.
    }
  };

  const openCreateWorkoutModal = () => {
    loadRecentWorkouts();
    setEditingWorkoutId(null);
    setSelectedWorkoutType(null);
    setWDate(currentDate);
    setWName('');
    setWTrackingType('sets_reps');
    setWSets('');
    setWReps('');
    setWWeight('');
    setWDuration('');
    setWCalories('');
    setWTarget('Muscle');
    setWNotes('');
    setIsWorkoutModalOpen(true);
  };

  useNewEntry(() => openCreateWorkoutModal(), !loading);

  const handleEditWorkout = (w) => {
    setEditingWorkoutId(w._id);
    setWDate(w.date || currentDate);
    setWNotes(w.notes || '');
    fillWorkout(w);
    setIsWorkoutModalOpen(true);
  };

  // Puts a saved exercise in the form, with its sets or minutes.
  const fillWorkout = (w) => {
    setSelectedWorkoutType({ name: w.name }); // Don't search until the name changes.
    // Calories the app worked out keep following the sets and minutes; a number the user typed stays.
    const followEstimate = (met) => {
      const estimate = calculateWorkoutCalories({ ...w, met, weightKg: latestUserWeight });
      if (estimate === w.caloriesBurned) setWCalories((now) => (now === w.caloriesBurned ? '' : now));
    };
    exerciseNamed(w.name)
      .then((found) => {
        followEstimate(found?.met);
        if (!found) return;
        // Another exercise may have been chosen in the meantime.
        setSelectedWorkoutType((now) => (now?.name === w.name && !now.met ? found : now));
      })
      .catch(() => {}); // Only the picture and the estimate need it.
    setWName(name(w.name || ''));
    setWTrackingType(w.trackingType || (w.sets > 0 ? 'sets_reps' : 'duration'));
    setWSets(w.sets !== undefined && w.sets !== null ? w.sets : '');
    setWReps(w.reps !== undefined && w.reps !== null ? w.reps : '');
    setWWeight(w.weight !== undefined && w.weight !== 0 && w.weight !== null ? w.weight : '');
    setWDuration(w.durationMinutes !== undefined && w.durationMinutes !== null ? w.durationMinutes : '');
    setWCalories(w.caloriesBurned !== undefined && w.caloriesBurned !== null ? w.caloriesBurned : '');
    setWTarget(w.target || 'Muscle');
  };

  const openCreateMetricModal = () => {
    setEditingMetricId(null);
    setMDate(currentDate);
    setMWeight('');
    setMHeight('');
    setMWaist('');
    setMBodyFat('');
    setMChest('');
    setMArm('');
    setMShoulders('');
    setMHips('');
    setMThighs('');
    setMCalves('');
    setMNeck('');
    setMNotes('');
    setIsMetricModalOpen(true);
  };

  const handleEditMetric = (metric) => {
    setEditingMetricId(metric._id);
    setMDate(metric.date || currentDate);
    if (unitSystem === 'imperial') {
      setMWeight(metric.weightKg ? kgToLbs(metric.weightKg) : '');
      setMHeight(metric.heightCm ? cmToIn(metric.heightCm) : '');
      setMWaist(metric.waistCm ? cmToIn(metric.waistCm) : '');
      setMBodyFat(metric.bodyFatPercent !== undefined && metric.bodyFatPercent !== null ? metric.bodyFatPercent : '');
      setMChest(metric.chestCm ? cmToIn(metric.chestCm) : '');
      setMArm(metric.armCm ? cmToIn(metric.armCm) : '');
      setMShoulders(metric.shouldersCm ? cmToIn(metric.shouldersCm) : '');
      setMHips(metric.hipsCm ? cmToIn(metric.hipsCm) : '');
      setMThighs(metric.thighsCm ? cmToIn(metric.thighsCm) : '');
      setMCalves(metric.calvesCm ? cmToIn(metric.calvesCm) : '');
      setMNeck(metric.neckCm ? cmToIn(metric.neckCm) : '');
    } else {
      setMWeight(metric.weightKg !== undefined && metric.weightKg !== null ? metric.weightKg : '');
      setMHeight(metric.heightCm !== undefined && metric.heightCm !== null ? metric.heightCm : '');
      setMWaist(metric.waistCm !== undefined && metric.waistCm !== null ? metric.waistCm : '');
      setMBodyFat(metric.bodyFatPercent !== undefined && metric.bodyFatPercent !== null ? metric.bodyFatPercent : '');
      setMChest(metric.chestCm !== undefined && metric.chestCm !== null ? metric.chestCm : '');
      setMArm(metric.armCm !== undefined && metric.armCm !== null ? metric.armCm : '');
      setMShoulders(metric.shouldersCm !== undefined && metric.shouldersCm !== null ? metric.shouldersCm : '');
      setMHips(metric.hipsCm !== undefined && metric.hipsCm !== null ? metric.hipsCm : '');
      setMThighs(metric.thighsCm !== undefined && metric.thighsCm !== null ? metric.thighsCm : '');
      setMCalves(metric.calvesCm !== undefined && metric.calvesCm !== null ? metric.calvesCm : '');
      setMNeck(metric.neckCm !== undefined && metric.neckCm !== null ? metric.neckCm : '');
    }
    setMNotes(metric.notes || '');
    setIsMetricModalOpen(true);
  };

  const handleToggleModalUnit = (targetUnit) => {
    if (targetUnit === unitSystem) return;
    if (targetUnit === 'imperial') {
      // metric -> imperial
      if (mWeight) setMWeight(kgToLbs(mWeight));
      if (mHeight) setMHeight(cmToIn(mHeight));
      if (mWaist) setMWaist(cmToIn(mWaist));
      if (mChest) setMChest(cmToIn(mChest));
      if (mArm) setMArm(cmToIn(mArm));
      if (mShoulders) setMShoulders(cmToIn(mShoulders));
      if (mHips) setMHips(cmToIn(mHips));
      if (mThighs) setMThighs(cmToIn(mThighs));
      if (mCalves) setMCalves(cmToIn(mCalves));
      if (mNeck) setMNeck(cmToIn(mNeck));
    } else {
      // imperial -> metric
      if (mWeight) setMWeight(lbsToKg(mWeight));
      if (mHeight) setMHeight(inToCm(mHeight));
      if (mWaist) setMWaist(inToCm(mWaist));
      if (mChest) setMChest(inToCm(mChest));
      if (mArm) setMArm(inToCm(mArm));
      if (mShoulders) setMShoulders(inToCm(mShoulders));
      if (mHips) setMHips(inToCm(mHips));
      if (mThighs) setMThighs(inToCm(mThighs));
      if (mCalves) setMCalves(inToCm(mCalves));
      if (mNeck) setMNeck(inToCm(mNeck));
    }
    handleUnitSystemChange(targetUnit);
  };

  const handleWorkoutSubmit = async () => {
    if (!wName.trim()) return;

    const finalCalories = wCalories ? Number(wCalories) : estimatedCalories;
    const inSets = wTrackingType === 'sets_reps';

    const payload = {
      date: wDate,
      name: englishName(language, wName.trim()),
      trackingType: wTrackingType,
      sets: inSets ? Number(wSets) || 3 : 0,
      reps: inSets ? Number(wReps) || 10 : 0,
      weight: inSets ? Number(wWeight) || 0 : 0,
      durationMinutes: inSets ? setsTime : Number(wDuration) || 30,
      caloriesBurned: finalCalories,
      target: wTarget,
      notes: wNotes.trim(),
    };

    if (!user) {
      const mockWorkout = {
        _id: editingWorkoutId || `guest-workout-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingWorkoutId) {
        setWorkouts((prev) => prev.map((w) => (w._id === editingWorkoutId ? mockWorkout : w)));
        notifyGuestAction();
      } else {
        setWorkouts((prev) => [mockWorkout, ...prev]);
        notifyGuestAction();
      }
      setIsWorkoutModalOpen(false);
      setEditingWorkoutId(null);
      setWName('');
      setWNotes('');
      setWCalories('');
      return;
    }

    try {
      if (editingWorkoutId) {
        const res = await api.put(`/workouts/${editingWorkoutId}`, payload);
        setIsWorkoutModalOpen(false);
        setEditingWorkoutId(null);
        if (res.data) {
          setWorkouts((prev) =>
            prev.map((w) => (w._id === editingWorkoutId ? res.data : w))
          );
        }
        notifyUpdated('Workout');
      } else {
        const res = await api.post('/workouts', payload);
        setIsWorkoutModalOpen(false);
        if (res.data) setWorkouts((prev) => [res.data, ...prev]);
        notifyCreated('Workout');
      }
      setWName('');
      setWNotes('');
      setWCalories('');
      fetchData(false);
    } catch (err) {
      console.error('Failed to log workout', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const otherMeasurements = [
    ['waist', mWaist, setMWaist],
    ['chest', mChest, setMChest],
    ['arms', mArm, setMArm],
    ['shoulders', mShoulders, setMShoulders],
    ['hips', mHips, setMHips],
    ['thighs', mThighs, setMThighs],
    ['calves', mCalves, setMCalves],
    ['neck', mNeck, setMNeck],
  ];
  const hasMeasurement = [mWeight, mHeight, mBodyFat, ...otherMeasurements.map(([, value]) => value)].some((v) => v !== '');

  const chooseMeasure = (type) => {
    setWTrackingType(type);
    if (type === 'duration' && !wDuration) setWDuration(30);
    if (type === 'sets_reps' && !wSets) setWSets(3);
    if (type === 'sets_reps' && !wReps) setWReps(10);
  };
  const chooseTarget = (target) => {
    setWTarget(target);
    chooseMeasure(target === 'Muscle' ? 'sets_reps' : 'duration');
  };

  const handleMetricSubmit = async () => {
    if (!hasMeasurement) return;

    const isImp = unitSystem === 'imperial';
    // A field left blank is sent as null, so clearing one on an old entry clears it.
    const toNumber = (value, convert) => (value === '' ? null : isImp && convert ? convert(value) : Number(value));

    const payload = {
      date: mDate,
      weightKg: toNumber(mWeight, lbsToKg),
      bodyFatPercent: toNumber(mBodyFat),
      heightCm: toNumber(mHeight, inToCm),
      waistCm: toNumber(mWaist, inToCm),
      chestCm: toNumber(mChest, inToCm),
      armCm: toNumber(mArm, inToCm),
      shouldersCm: toNumber(mShoulders, inToCm),
      hipsCm: toNumber(mHips, inToCm),
      thighsCm: toNumber(mThighs, inToCm),
      calvesCm: toNumber(mCalves, inToCm),
      neckCm: toNumber(mNeck, inToCm),
      notes: mNotes.trim(),
    };

    if (!user) {
      const mockMetric = {
        _id: editingMetricId || `guest-metric-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingMetricId) {
        setBodyMetrics((prev) => prev.map((m) => (m._id === editingMetricId ? mockMetric : m)));
        notifyGuestAction();
      } else {
        setBodyMetrics((prev) => [...prev.filter((m) => m.date !== mDate), mockMetric]);
        notifyGuestAction();
      }
      openCreateMetricModal();
      setIsMetricModalOpen(false);
      return;
    }

    try {
      if (editingMetricId) {
        const res = await api.put(`/body-metrics/${editingMetricId}`, payload);
        setIsMetricModalOpen(false);
        setEditingMetricId(null);
        if (res.data) {
          setBodyMetrics((prev) =>
            prev.map((m) => (m._id === editingMetricId ? res.data : m))
          );
        }
        notifyUpdated('Measurement');
      } else {
        const res = await api.post('/body-metrics', payload);
        setIsMetricModalOpen(false);
        if (res.data) setBodyMetrics((prev) => [...prev.filter((m) => m.date !== mDate), res.data]);
        notifyCreated('Measurement');
      }
      openCreateMetricModal();
      setIsMetricModalOpen(false);
      fetchData(false);
    } catch (err) {
      console.error('Failed to log body metric', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDeleteWorkout = async (wId) => {
    const isConfirmed = await confirmDelete('workout', name(workouts.find((w) => w._id === wId)?.name));
    if (!isConfirmed) return;

    setWorkouts((prev) => prev.filter((w) => w._id !== wId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/workouts/${wId}`);
      notifyDeleted('Workout');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete workout', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };

  const handleDeleteMetric = async (mId) => {
    const isConfirmed = await confirmDelete('measurement', formatDisplayDate(bodyMetrics.find((m) => m._id === mId)?.date));
    if (!isConfirmed) return;

    setBodyMetrics((prev) => prev.filter((m) => m._id !== mId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/body-metrics/${mId}`);
      notifyDeleted('Measurement');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete measurement', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };


  const totalCaloriesBurned = workouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
  const totalWorkoutMinutes = workouts.reduce((sum, w) => sum + (w.durationMinutes || 0), 0);
  const latestWeight = bodyMetrics.slice().reverse().find((m) => m.weightKg)?.weightKg;
  const firstWeightEntry = bodyMetrics.find((m) => m.weightKg);
  const isImperial = unitSystem === 'imperial';
  const weightUnit = t(isImperial ? 'units.lb' : 'units.kg');
  const lengthUnit = t(isImperial ? 'units.in' : 'units.cm');
  const metricUnit = (cfg) => t(`units.${isImperial ? cfg.imperial : cfg.metric}`);
  const showWeight = (kg) => num(isImperial ? kgToLbs(kg) : Number(Number(kg).toFixed(1)));
  const weightChange =
    latestWeight && firstWeightEntry && bodyMetrics.filter((m) => m.weightKg).length > 1
      ? Number(((isImperial ? kgToLbs(latestWeight) - kgToLbs(firstWeightEntry.weightKg) : latestWeight - firstWeightEntry.weightKg)).toFixed(1))
      : null;

  // Compute full multi-metric chart data
  const chartData = useMemo(() => {
    return bodyMetrics.map((m) => {
      const isImp = unitSystem === 'imperial';
      return {
        date: formatLongDate(m.date, language, { day: 'numeric', month: 'short' }),
        fullDate: m.date,
        weight: m.weightKg !== undefined && m.weightKg !== null ? (isImp ? kgToLbs(m.weightKg) : m.weightKg) : null,
        waist: m.waistCm !== undefined && m.waistCm !== null ? (isImp ? cmToIn(m.waistCm) : m.waistCm) : null,
        height: m.heightCm !== undefined && m.heightCm !== null ? (isImp ? cmToIn(m.heightCm) : m.heightCm) : null,
        bodyFat: m.bodyFatPercent !== undefined && m.bodyFatPercent !== null ? m.bodyFatPercent : null,
        chest: m.chestCm !== undefined && m.chestCm !== null ? (isImp ? cmToIn(m.chestCm) : m.chestCm) : null,
        arms: m.armCm !== undefined && m.armCm !== null ? (isImp ? cmToIn(m.armCm) : m.armCm) : null,
        shoulders: m.shouldersCm !== undefined && m.shouldersCm !== null ? (isImp ? cmToIn(m.shouldersCm) : m.shouldersCm) : null,
        hips: m.hipsCm !== undefined && m.hipsCm !== null ? (isImp ? cmToIn(m.hipsCm) : m.hipsCm) : null,
        thighs: m.thighsCm !== undefined && m.thighsCm !== null ? (isImp ? cmToIn(m.thighsCm) : m.thighsCm) : null,
        calves: m.calvesCm !== undefined && m.calvesCm !== null ? (isImp ? cmToIn(m.calvesCm) : m.calvesCm) : null,
        neck: m.neckCm !== undefined && m.neckCm !== null ? (isImp ? cmToIn(m.neckCm) : m.neckCm) : null,
      };
    });
  }, [bodyMetrics, unitSystem, language]);

  // Determine active metrics that actually have at least one valid data point across the dataset
  const activeMetrics = useMemo(() => {
    const keys = Object.keys(METRIC_CONFIG);
    return keys.filter((k) =>
      chartData.some((d) => d[k] !== null && d[k] !== undefined && !isNaN(d[k]))
    );
  }, [chartData]);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('body.fitnessTitle', 'Fitness')}
        subtitle={formatLongDate(currentDate, language)}
        actions={
          <>
            <button type="button" onClick={openCreateMetricModal} className={`${pill.base} ${pill.surface} rounded-full`}>
              <Scale className="w-4 h-4" aria-hidden="true" />
              {t('fitness.measurements', 'Measurements')}
            </button>
            <button type="button" onClick={openCreateWorkoutModal} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('fitness.logWorkout', 'Log Workout')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Tile tone="coral" title={t('body.burned', 'Burned today')} className="col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big className="text-[3rem]">{num(totalCaloriesBurned)}</Big>
            <Meta className="pb-1">{t('units.kcal')}</Meta>
          </div>
          <Meta>{t(workouts.length === 1 ? 'body.exerciseOne' : 'body.exercises', '{n} exercises logged').replace('{n}', num(workouts.length))}</Meta>
        </Tile>
        <Tile tone="indigo" title={t('body.trainingTime', 'Training time')}>
          <Big>{formatDuration(totalWorkoutMinutes, language)}</Big>
          <Meta className="mt-auto">{t('body.trainingHint', 'Across today’s workouts')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('body.weight', 'Weight')}>
          <Big>
            {latestWeight ? showWeight(latestWeight) : '—'}
            {latestWeight && <span className="text-lg font-bold ms-1.5">{weightUnit}</span>}
          </Big>
          <Meta className="mt-auto">
            {!latestWeight
              ? t('body.weightNone')
              : weightChange === null
              ? t('body.weightFirst', 'Your first measurement')
              : t('body.weightChange', '{d} {u} since {date}')
                  .replace('{d}', `${weightChange > 0 ? '+' : ''}${num(weightChange)}`)
                  .replace('{u}', weightUnit)
                  .replace('{date}', formatLongDate(firstWeightEntry.date, language, { day: 'numeric', month: 'short' }))}
          </Meta>
          {targetWeight && <Meta>{t('body.weightGoal').replace('{n}', showWeight(targetWeight)).replace('{u}', weightUnit)}</Meta>}
        </Tile>
      </div>

      {/* Workouts Section */}
      <div className="space-y-4">
        <LogHeader title={t('logs.workouts')} count={workouts.length} />

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : workouts.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title={t('fitness.noWorkoutsToday', 'No workouts recorded today')}
            description={t('fitness.noWorkoutsDesc', 'Add a workout to see the calories you burned.')}
            actionText={t('fitness.logWorkout', 'Log Workout')}
            onAction={openCreateWorkoutModal}
          />
        ) : (
          <LogList>
            {workouts.map((w) => {
              const inSets = w.trackingType ? w.trackingType === 'sets_reps' : w.sets > 0;
              return (
                <LogRow
                  key={w._id}
                  icon={inSets ? Dumbbell : Activity}
                  tone="coral"
                  title={name(w.name)}
                  meta={[
                    t(`form.workoutTypes.${w.target}`, w.target),
                    inSets
                      ? t(w.weight > 0 ? 'logs.setsWeight' : 'logs.sets')
                          .replace('{s}', num(w.sets))
                          .replace('{r}', num(w.reps))
                          .replace('{w}', num(w.weight))
                      : formatDuration(w.durationMinutes, language),
                  ]}
                  value={qty(w.caloriesBurned, 'kcal')}
                  note={w.notes}
                  onEdit={() => handleEditWorkout(w)}
                  onDelete={() => handleDeleteWorkout(w._id)}
                />
              );
            })}
          </LogList>
        )}
      </div>

      {/* Body Metrics Trend & History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7">
        <Card
          hover
          title={t('fitness.measurements')}
          subtitle={t('fitness.overTime')}
          icon={LineChartIcon}
          className="lg:col-span-2"
          badge={
            <div className="flex bg-subtle p-0.5 rounded-2xl">
              <button
                type="button"
                onClick={() => handleUnitSystemChange('metric')}
                className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${unitSystem === 'metric'
                  ? 'bg-surface text-primary '
                  : 'text-secondary hover:text-primary'
                  }`}
              >
                {t('units.kg')} / {t('units.cm')}
              </button>
              <button
                type="button"
                onClick={() => handleUnitSystemChange('imperial')}
                className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${unitSystem === 'imperial'
                  ? 'bg-surface text-primary '
                  : 'text-secondary hover:text-primary'
                  }`}
              >
                {t('units.lb')} / {t('units.in')}
              </button>
            </div>
          }
        >
          {activeMetrics.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-xs text-secondary italic bg-subtle/50 rounded-xl border border-dashed border-theme mt-2 p-6 text-center">
              <Scale className="w-10 h-10 text-muted mb-2 stroke-1" />
              <p className="font-bold text-primary text-sm not-italic">{t('logs.noMeasurements')}</p>
              <p className="text-secondary mt-1 max-w-xs">
                {t('fitness.overTimeEmpty')}
              </p>
              <Button
                variant="outline"
                size="sm"
                icon={Plus}
                onClick={openCreateMetricModal}
                className="mt-4"
              >
                {t('fitness.addMeasurement')}
              </Button>
            </div>
          ) : (
            <div className="space-y-3 mt-1">
              {/* Interactive Metric Filter Pill Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedGraphMetric('all')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-2xl transition-all cursor-pointer border ${selectedGraphMetric === 'all'
                    ? 'bg-accent text-[var(--color-on-accent)] border-accent '
                    : 'bg-subtle text-secondary border-theme hover:text-primary hover:bg-surface'
                    }`}
                >
                  {t('common.all')} ({num(activeMetrics.length)})
                </button>
                {activeMetrics.map((key) => {
                  const cfg = METRIC_CONFIG[key];
                  const isSelected = selectedGraphMetric === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedGraphMetric(key)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-2xl transition-all cursor-pointer border flex items-center gap-1.5 ${isSelected
                        ? 'bg-surface text-primary border-accent '
                        : 'bg-subtle text-secondary border-theme hover:text-primary hover:bg-surface'
                        }`}
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
                      <span>{t(`fitness.${key}`)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Multi-Line Recharts Plot */}
              <div className="h-64 sm:h-72 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 10, left: selectedGraphMetric === 'all' ? 10 : -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#888888" opacity={0.12} />
                    <XAxis dataKey="date" stroke="#888888" fontSize={12} tickLine={false} />
                    {/* Each measurement has its own scale, so a change in weight still
                        shows next to height. The numbers appear for one at a time. */}
                    {activeMetrics.map((key) => (
                      <YAxis key={key} yAxisId={key} hide={selectedGraphMetric !== key} stroke="#888888" fontSize={12} tickLine={false} tickFormatter={(n) => num(Math.round(n * 10) / 10)} domain={['dataMin - 1', 'dataMax + 1']} />
                    ))}
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const fullDate = payload[0]?.payload?.fullDate || label;
                          return (
                            <div className="bg-subtle rounded-xl shadow-xl p-3 text-xs space-y-1.5 min-w-[180px]">
                              <span className="font-bold text-primary block pb-1 border-b border-subtle">
                                {formatDisplayDate(fullDate)}
                              </span>
                              <div className="space-y-1">
                                {payload.map((entry) => {
                                  const cfg = METRIC_CONFIG[entry.dataKey];
                                  if (!cfg || entry.value === null || entry.value === undefined) return null;
                                  return (
                                    <div key={entry.dataKey} className="flex items-center justify-between gap-3">
                                      <span className="flex items-center gap-1.5 font-medium text-secondary">
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
                                        {t(`fitness.${entry.dataKey}`)}:
                                      </span>
                                      <span className="font-extrabold text-primary">
                                        {num(entry.value)} {metricUnit(cfg)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Legend content={<ChartLegend />} />
                    {activeMetrics.map((key) => {
                      const cfg = METRIC_CONFIG[key];
                      const isVisible = selectedGraphMetric === 'all' || selectedGraphMetric === key;
                      if (!isVisible) return null;
                      return (
                        <Line
                          key={key}
                          type="monotone"
                          dataKey={key}
                          name={`${t(`fitness.${key}`)} (${metricUnit(cfg)})`}
                          stroke={cfg.color}
                          strokeWidth={2.5}
                          dot={{ r: 3.5, strokeWidth: 1 }}
                          activeDot={{ r: 6 }}
                          connectNulls
                          yAxisId={key}
                        />
                      );
                    })}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Card>

        {/* Recent Past measurements History Card */}
        <Card
          hover
          title={t('logs.measurements')}
          subtitle={t('islamic.fastHistorySubtitle')}
          icon={Scale}
          action={
            <Button variant="ghost" size="xs" icon={Plus} onClick={openCreateMetricModal}>
              {t('log.button')}
            </Button>
          }
        >
          {bodyMetrics.length === 0 ? (
            <p className="text-sm text-muted py-2">{t('logs.noMeasurements')}</p>
          ) : (
            <>
              <LogList inCard>
                {bodyMetrics
                  .slice()
                  .reverse()
                  .slice(0, metricCount)
                  .map((m, idx) => (
                    <LogRow
                      key={m._id || idx}
                      icon={Scale}
                      tone="indigo"
                      title={formatDisplayDate(m.date)}
                      value={m.weightKg ? inWeight(m.weightKg) : null}
                      meta={[
                        ...MEASURES.map(([field, label]) => m[field] && `${t(`fitness.${label}`)} ${inLength(m[field])}`),
                        m.bodyFatPercent != null && `${t('fitness.bodyFat')} ${num(m.bodyFatPercent)}${t('units.percent')}`,
                      ]}
                      note={m.notes}
                      onEdit={() => handleEditMetric(m)}
                      onDelete={() => handleDeleteMetric(m._id)}
                    />
                  ))}
              </LogList>
              <ShowMore total={bodyMetrics.length} visible={metricCount} onMore={() => setMetricCount((n) => n + 10)} />
            </>
          )}
        </Card>
      </div>

      {/* Workout Modal */}
      <Modal
        isOpen={isWorkoutModalOpen}
        onClose={() => setIsWorkoutModalOpen(false)}
        title={editingWorkoutId ? t('fitness.editWorkout') : t('fitness.logWorkout')}
        subtitle={editingWorkoutId ? undefined : t('fitness.logWorkoutSubtitle')}
        icon={Dumbbell}
        tone="coral"
        size="md"
      >
        <ModalForm onSubmit={handleWorkoutSubmit}>
          {!editingWorkoutId && (
            <RepeatStrip
              onPick={fillWorkout}
              entries={recentWorkouts.map((w) => ({
                id: w._id,
                label: `${name(w.name)} · ${w.sets > 0 ? `${num(w.sets)} × ${num(w.reps)}` : formatDuration(w.durationMinutes, language)}`,
                entry: w,
              }))}
            />
          )}

          <div className="flex flex-col gap-2.5">
            <SuggestField
              label={t('fitness.searchServerLib')}
              search
              required
              data-autofocus
              placeholder={t('fitness.searchExercisePlaceholder')}
              value={wName}
              onChange={(text) => {
                setWName(text);
                setSelectedWorkoutType(null);
              }}
              suggestions={wSuggestions}
              open={showWSuggestions}
              onOpenChange={setShowWSuggestions}
              onPick={handleSelectWorkoutType}
              loading={searchingSuggestions}
              custom={`${t('fitness.setCustomExercise')} “${wName.trim()}”`}
              onCustom={() => setSelectedWorkoutType({ name: wName.trim() })}
              renderItem={(wt) => (
                <span className="flex items-center gap-3 min-w-0">
                  <ExerciseThumb photo={wt.photo} />
                  <span className="block min-w-0">
                    <span className="block text-sm font-semibold text-primary">{name(wt.name)}</span>
                    <span className="block text-[13px] text-muted">
                      {wt.muscles ? exerciseWords(language, wt.muscles) : t(`form.workoutTypes.${wt.target}`, wt.target || '')}
                      {' · '}
                      {wt.trackingType === 'duration'
                        ? `${num(wt.defaultDuration || 30)} ${t('common.minutes')}`
                        : `${num(wt.defaultSets || 3)} × ${num(wt.defaultReps || 10)}`}
                    </span>
                  </span>
                </span>
              )}
            />
            {selectedWorkoutType?.muscles && <ExerciseDetails exercise={selectedWorkoutType} />}
            {!editingWorkoutId && (
              <Choices
                as="strip"
                value={englishName(language, wName)}
                onChange={(picked) => handleSelectWorkoutType(QUICK_EXERCISES.find((s) => s.name === picked))}
                options={QUICK_EXERCISES.map((s) => ({ value: s.name, label: name(s.name) }))}
              />
            )}
          </div>

          <Choices
            label={t('fitness.targetCategory')}
            value={wTarget}
            onChange={chooseTarget}
            options={TARGET_TYPES.map((type) => ({ value: type, label: t(`form.workoutTypes.${type}`, type) }))}
          />

          <Choices
            label={t('form.measureBy')}
            as="segment"
            value={wTrackingType}
            onChange={chooseMeasure}
            options={[
              { value: 'sets_reps', label: t('fitness.setsAndReps') },
              { value: 'duration', label: t('form.minutesOnly') },
            ]}
          />

          {wTrackingType === 'sets_reps' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <NumberField label={t('fitness.sets')} stepBy={1} min={1} step="1" inputMode="numeric" required value={wSets} onChange={setWSets} placeholder="3" />
              <NumberField label={t('fitness.reps')} stepBy={1} min={1} step="1" inputMode="numeric" required value={wReps} onChange={setWReps} placeholder="10" />
              <NumberField label={`${t('fitness.weight')} (${t('units.kg')})`} stepBy={2.5} value={wWeight} onChange={setWWeight} placeholder={t('form.bodyweight')} className="col-span-2 sm:col-span-1" />
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <NumberField label={t('form.minutesOnly')} stepBy={5} min={1} step="any" inputMode="numeric" required value={wDuration} onChange={setWDuration} placeholder="30" />
              <Choices as="strip" value={Number(wDuration)} onChange={setWDuration} options={[15, 20, 30, 45, 60, 90].map((m) => ({ value: m, label: num(m) }))} />
            </div>
          )}

          <Summary
            tone="coral"
            label={wCalories ? t('calories.caloriesLabel') : t('fitness.liveCalorieEstimation')}
            value={num(wCalories ? Number(wCalories) : estimatedCalories)}
            unit={t('units.kcal')}
            note={wCalories ? undefined : [
              t('form.estimateNote').replace('{kg}', num(latestUserWeight)),
              setsTime > 0 && t('exerciseInfo.timeNote').replace('{n}', num(setsTime)),
            ].filter(Boolean).join(' ')}
          >
            {wCalories && estimatedCalories > 0 && Number(wCalories) !== estimatedCalories && (
              <button type="button" onClick={() => setWCalories('')} className="mt-2 min-h-9 text-[13px] font-bold underline underline-offset-2 cursor-pointer">
                {t('form.useEstimate').replace('{n}', num(estimatedCalories))}
              </button>
            )}
          </Summary>

          <DateInput label={t('fitness.workoutDate')} value={wDate} onChange={setWDate} required />

          <More open={Boolean(wNotes)}>
            <NumberField label={t('fitness.customCalorieOverride')} unit={t('units.kcal')} step="1" inputMode="numeric" value={wCalories} onChange={setWCalories} placeholder={String(estimatedCalories)} />
            <Field label={t('common.notes')} optional>
              <input type="text" placeholder={t('fitness.notesPlaceholder')} value={wNotes} onChange={(e) => setWNotes(e.target.value)} className="input-base" />
            </Field>
          </More>

          <ModalFooter submitLabel={editingWorkoutId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* Body Metric Modal */}
      <Modal
        isOpen={isMetricModalOpen}
        onClose={() => setIsMetricModalOpen(false)}
        title={editingMetricId ? t('fitness.editMeasurements') : t('fitness.logMeasurements')}
        subtitle={t('fitness.logMeasurementsSubtitle')}
        icon={Scale}
        tone="coral"
        size="md"
      >
        <ModalForm onSubmit={handleMetricSubmit}>
          <Choices
            as="segment"
            untracked
            value={unitSystem}
            onChange={handleToggleModalUnit}
            options={[
              { value: 'metric', label: t('fitness.metricUnit') },
              { value: 'imperial', label: t('fitness.imperialUnit') },
            ]}
          />

          <NumberField label={t('fitness.weight')} unit={weightUnit} stepBy={0.1} value={mWeight} onChange={setMWeight} inputClassName="!text-2xl !font-extrabold" placeholder={latestWeight ? showWeight(latestWeight) : undefined} data-autofocus />

          <div className="grid grid-cols-2 gap-3">
            <NumberField label={t('fitness.height')} unit={lengthUnit} value={mHeight} onChange={setMHeight} placeholder={savedHeight ? num(isImperial ? cmToIn(savedHeight) : savedHeight) : undefined} hint={savedHeight ? t('form.heightKept') : undefined} />
            <NumberField label={t('fitness.bodyFat')} unit={t('units.percent')} max={100} value={mBodyFat} onChange={setMBodyFat} />
          </div>

          {liveBmi ? (
            <Summary tone="coral" label={t('form.bmiLabel')} value={num(liveBmi.bmi)} note={t(`form.bmi.${liveBmi.kind}`)} />
          ) : (
            <p className="text-[13px] text-muted">{t('form.bmiHint')}</p>
          )}

          <DateInput label={t('fitness.workoutDate')} value={mDate} onChange={setMDate} required />

          <More label={t('fitness.bodyDimensions')} open={Boolean(mNotes) || otherMeasurements.some(([, value]) => value !== '')}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {otherMeasurements.map(([key, value, onChange]) => (
                <NumberField key={key} label={t(`fitness.${key}`)} unit={lengthUnit} value={value} onChange={onChange} />
              ))}
            </div>
            <Field label={t('common.notes')} optional>
              <input type="text" placeholder={t('fitness.measurementNotesPlaceholder')} value={mNotes} onChange={(e) => setMNotes(e.target.value)} className="input-base" />
            </Field>
          </More>

          <ModalFooter submitLabel={editingMetricId ? t('settings.saveChanges') : undefined} disabled={!hasMeasurement} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default FitnessTracker;
