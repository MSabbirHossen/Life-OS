import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber, formatDuration } from '../utils/hijri';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, More, NumberField, SuggestField, Summary } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import { DateInput } from '../components/DateInput';
import api from '../utils/api';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import {
  Dumbbell,
  Plus,
  Trash2,
  Edit2,
  Activity,
  Scale,
  LineChart as LineChartIcon,
  Zap,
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

const POPULAR_WORKOUT_STAPLES = [
  {
    name: 'Barbell Bench Press',
    target: 'Muscle',
    trackingType: 'sets_reps',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 60,
    met: 6.0,
    muscle: 'Chest',
    source: 'Common exercise',
  },
  {
    name: 'Barbell Back Squat',
    target: 'Muscle',
    trackingType: 'sets_reps',
    defaultSets: 4,
    defaultReps: 8,
    defaultWeight: 70,
    met: 7.5,
    muscle: 'Quads & Glutes',
    source: 'Common exercise',
  },
  {
    name: 'Deadlift (Conventional)',
    target: 'Muscle',
    trackingType: 'sets_reps',
    defaultSets: 4,
    defaultReps: 6,
    defaultWeight: 80,
    met: 8.0,
    muscle: 'Full Posterior Chain',
    source: 'Common exercise',
  },
  {
    name: 'Outdoor Running',
    target: 'Cardio',
    trackingType: 'duration',
    defaultDuration: 30,
    met: 9.8,
    muscle: 'Cardiovascular',
    source: 'Common exercise',
  },
  {
    name: 'Jump Rope (Skipping)',
    target: 'Cardio',
    trackingType: 'duration',
    defaultDuration: 20,
    met: 11.0,
    muscle: 'Full Body & Calves',
    source: 'Common exercise',
  },
  {
    name: 'Stationary Cycling',
    target: 'Cardio',
    trackingType: 'duration',
    defaultDuration: 30,
    met: 7.0,
    muscle: 'Quads & Cardio',
    source: 'Common exercise',
  },
  {
    name: 'Yoga (Vinyasa Flow)',
    target: 'Flexibility',
    trackingType: 'duration',
    defaultDuration: 45,
    met: 3.5,
    muscle: 'Mobility & Flexibility',
    source: 'Common exercise',
  },
];

const TARGET_COLORS = {
  Muscle: 'indigo',
  Cardio: 'rose',
  Flexibility: 'purple',
  Sports: 'emerald',
};

// Metric Configuration with Colors, Units, and Icons
const METRIC_CONFIG = {
  weight: { key: 'weight', label: 'Weight', color: '#6366F1', unitMetric: 'kg', unitImperial: 'lbs' },
  waist: { key: 'waist', label: 'Waist', color: '#10B981', unitMetric: 'cm', unitImperial: 'in' },
  height: { key: 'height', label: 'Height', color: '#06B6D4', unitMetric: 'cm', unitImperial: 'in' },
  bodyFat: { key: 'bodyFat', label: 'Body Fat', color: '#F59E0B', unitMetric: '%', unitImperial: '%' },
  chest: { key: 'chest', label: 'Chest', color: '#EC4899', unitMetric: 'cm', unitImperial: 'in' },
  arms: { key: 'arms', label: 'Arms', color: '#8B5CF6', unitMetric: 'cm', unitImperial: 'in' },
  shoulders: { key: 'shoulders', label: 'Shoulders', color: '#3B82F6', unitMetric: 'cm', unitImperial: 'in' },
  hips: { key: 'hips', label: 'Hips', color: '#14B8A6', unitMetric: 'cm', unitImperial: 'in' },
  thighs: { key: 'thighs', label: 'Thighs', color: '#F97316', unitMetric: 'cm', unitImperial: 'in' },
  calves: { key: 'calves', label: 'Calves', color: '#84CC16', unitMetric: 'cm', unitImperial: 'in' },
  neck: { key: 'neck', label: 'Neck', color: '#A855F7', unitMetric: 'cm', unitImperial: 'in' },
};

// Unit Conversion Constants & Helpers
const KG_TO_LBS = 2.20462;
const CM_TO_IN = 0.393701;
const IN_TO_CM = 2.54;

const kgToLbs = (kg) => (kg !== undefined && kg !== null && kg !== '' ? Number((Number(kg) * KG_TO_LBS).toFixed(1)) : '');
const lbsToKg = (lbs) => (lbs !== undefined && lbs !== null && lbs !== '' ? Number((Number(lbs) / KG_TO_LBS).toFixed(2)) : '');
const cmToIn = (cm) => (cm !== undefined && cm !== null && cm !== '' ? Number((Number(cm) * CM_TO_IN).toFixed(1)) : '');
const inToCm = (inches) => (inches !== undefined && inches !== null && inches !== '' ? Number((Number(inches) * IN_TO_CM).toFixed(1)) : '');

export const FitnessTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const currentDate = selectedDate || getFormattedDate();


  const [workouts, setWorkouts] = useState([]);
  const [bodyMetrics, setBodyMetrics] = useState([]);
  const [loading, setLoading] = useState(true);

  // Unit System State ('metric' = kg, cm | 'imperial' = lbs, in)
  const [unitSystem, setUnitSystem] = useState(
    () => localStorage.getItem('lifeos_fitness_unit_system') || 'metric'
  );

  const handleUnitSystemChange = (newUnit) => {
    setUnitSystem(newUnit);
    try {
      localStorage.setItem('lifeos_fitness_unit_system', newUnit);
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
  const [wMet, setWMet] = useState('');
  const [wIdealCalPerSet, setWIdealCalPerSet] = useState(8);
  const [wIdealCalPerMin, setWIdealCalPerMin] = useState(6);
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

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [workoutsRes, metricsRes] = await Promise.all([
        api.get(`/workouts?date=${currentDate}`),
        api.get('/body-metrics'),
      ]);
      setWorkouts(workoutsRes.data || []);
      setBodyMetrics(metricsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch fitness data', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);

  // Latest user weight for calorie estimation (defaults to 70kg)
  const latestUserWeight = useMemo(() => {
    const found = bodyMetrics.slice().reverse().find((m) => m.weightKg && m.weightKg > 0);
    return found ? found.weightKg : 70;
  }, [bodyMetrics]);

  // Live calorie calculation formula based on MET, duration/sets, and user weight
  const estimatedCalories = useMemo(() => {
    const weightKg = latestUserWeight;
    if (wTrackingType === 'duration') {
      const met = Number(wMet) || (wTarget === 'Cardio' ? 8.5 : wTarget === 'Sports' ? 7.5 : wTarget === 'Flexibility' ? 3.5 : 6.0);
      const hours = (Number(wDuration) || 0) / 60;
      return Math.round(met * weightKg * hours);
    } else {
      // Strength sets & reps
      const sets = Number(wSets) || 0;
      const reps = Number(wReps) || 0;
      if (sets === 0 || reps === 0) return 0;
      const liftWeight = Number(wWeight) || 0;
      const weightBonus = liftWeight > 0 ? (liftWeight / 100) * 0.2 : 0;
      const calPerRep = 0.8 + weightBonus;
      const bodyFactor = weightKg / 70;
      return Math.max(5, Math.round(sets * reps * calPerRep * bodyFactor));
    }
  }, [wTrackingType, wDuration, wMet, wTarget, wSets, wReps, wWeight, latestUserWeight]);

  // Live BMI & Weight Status Calculation
  const liveBmi = useMemo(() => {
    if (!mWeight || !mHeight) return null;
    const w = parseFloat(mWeight);
    const h = parseFloat(mHeight);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return null;
    const weightKg = unitSystem === 'metric' ? w : w * 0.453592;
    const heightM = unitSystem === 'metric' ? h / 100 : (h * 2.54) / 100;
    if (heightM <= 0) return null;
    const bmiVal = weightKg / (heightM * heightM);
    if (isNaN(bmiVal) || !isFinite(bmiVal)) return null;
    const kind = bmiVal < 18.5 ? 'under' : bmiVal < 25 ? 'normal' : bmiVal < 30 ? 'over' : 'obese';
    return { bmi: Number(bmiVal.toFixed(1)), kind };
  }, [mWeight, mHeight, unitSystem]);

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
        const res = await api.get(`/workout-types/search?q=${encodeURIComponent(wName.trim())}`);
        if (stale) return;
        setWSuggestions(res.data || []);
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
  }, [wName, selectedWorkoutType]);

  const handleSelectWorkoutType = (wt) => {
    setSelectedWorkoutType(wt);
    setWName(wt.name);
    const target = wt.target || 'Muscle';
    setWTarget(target);
    const trackingType = wt.trackingType || (target === 'Cardio' || target === 'Sports' || target === 'Flexibility' ? 'duration' : 'sets_reps');
    setWTrackingType(trackingType);

    setWMet(wt.met || '');
    if (wt.caloriesPerSet) setWIdealCalPerSet(wt.caloriesPerSet);
    if (wt.defaultCaloriesPerMinute) setWIdealCalPerMin(wt.defaultCaloriesPerMinute);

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

  const openCreateWorkoutModal = () => {
    setEditingWorkoutId(null);
    setSelectedWorkoutType(null);
    setWMet('');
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

  const handleEditWorkout = (w) => {
    setEditingWorkoutId(w._id);
    setSelectedWorkoutType({ name: w.name }); // Don't search until the name changes.
    setWMet('');
    setWDate(w.date || currentDate);
    setWName(w.name || '');
    setWTrackingType(w.trackingType || (w.sets > 0 ? 'sets_reps' : 'duration'));
    setWSets(w.sets !== undefined && w.sets !== null ? w.sets : '');
    setWReps(w.reps !== undefined && w.reps !== null ? w.reps : '');
    setWWeight(w.weight !== undefined && w.weight !== 0 && w.weight !== null ? w.weight : '');
    setWDuration(w.durationMinutes !== undefined && w.durationMinutes !== null ? w.durationMinutes : '');
    setWCalories(w.caloriesBurned !== undefined && w.caloriesBurned !== null ? w.caloriesBurned : '');
    setWTarget(w.target || 'Muscle');
    setWNotes(w.notes || '');
    setIsWorkoutModalOpen(true);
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

    const payload = {
      date: wDate,
      name: wName.trim(),
      trackingType: wTrackingType,
      sets: wSets ? Number(wSets) : 3,
      reps: wReps ? Number(wReps) : 10,
      weight: wWeight ? Number(wWeight) : 0,
      durationMinutes: wDuration ? Number(wDuration) : 30,
      caloriesBurned: finalCalories,
      idealCaloriesPerSet: Number(wIdealCalPerSet),
      idealCaloriesPerMin: Number(wIdealCalPerMin),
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
        notifyGuestAction('Workout', 'updated');
      } else {
        setWorkouts((prev) => [mockWorkout, ...prev]);
        notifyGuestAction('Workout', 'logged');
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
      notifyError(err, 'Failed to save workout');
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
        notifyGuestAction('Measurement', 'updated');
      } else {
        setBodyMetrics((prev) => [...prev.filter((m) => m.date !== mDate), mockMetric]);
        notifyGuestAction('Measurement', 'logged');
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
      notifyError(err, 'Failed to save measurement');
    }
  };

  const handleDeleteWorkout = async (wId) => {
    const isConfirmed = await confirmDelete('workout', workouts.find((w) => w._id === wId)?.name);
    if (!isConfirmed) return;

    setWorkouts((prev) => prev.filter((w) => w._id !== wId));

    if (!user) {
      notifyGuestAction('Workout', 'deleted');
      return;
    }

    try {
      await api.delete(`/workouts/${wId}`);
      notifyDeleted('Workout');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete workout', err);
      notifyError(err, 'Failed to delete workout');
      fetchData(false);
    }
  };

  const handleDeleteMetric = async (mId) => {
    const isConfirmed = await confirmDelete('measurement', formatDisplayDate(bodyMetrics.find((m) => m._id === mId)?.date));
    if (!isConfirmed) return;

    setBodyMetrics((prev) => prev.filter((m) => m._id !== mId));

    if (!user) {
      notifyGuestAction('Measurement', 'deleted');
      return;
    }

    try {
      await api.delete(`/body-metrics/${mId}`);
      notifyDeleted('Measurement');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete measurement', err);
      notifyError(err, 'Failed to delete measurement');
      fetchData(false);
    }
  };


  const totalCaloriesBurned = workouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
  const totalWorkoutMinutes = workouts.reduce((sum, w) => sum + (w.durationMinutes || 0), 0);
  const latestWeight = bodyMetrics.slice().reverse().find((m) => m.weightKg)?.weightKg;
  const firstWeightEntry = bodyMetrics.find((m) => m.weightKg);
  const isImperial = unitSystem === 'imperial';
  const weightUnit = isImperial ? 'lb' : 'kg';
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Tile tone="coral" title={t('body.burned', 'Burned today')} className="col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big className="text-[3rem]">{num(totalCaloriesBurned)}</Big>
            <Meta className="pb-1">kcal</Meta>
          </div>
          <Meta>{t(workouts.length === 1 ? 'body.exerciseOne' : 'body.exercises', '{n} exercises logged').replace('{n}', num(workouts.length))}</Meta>
        </Tile>
        <Tile tone="indigo" title={t('body.trainingTime', 'Training time')}>
          <Big>{formatDuration(totalWorkoutMinutes, language)}</Big>
          <Meta className="mt-auto">{t('body.trainingHint', 'Across today’s workouts')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('body.weight', 'Weight')}>
          <Big>
            {latestWeight ? showWeight(latestWeight) : showWeight(latestUserWeight)}
            <span className="text-lg font-bold ms-1.5">{weightUnit}</span>
          </Big>
          <Meta className="mt-auto">
            {!latestWeight
              ? t('body.weightEstimate', 'Estimate. Add a measurement.')
              : weightChange === null
              ? t('body.weightFirst', 'Your first measurement')
              : t('body.weightChange', '{d} {u} since {date}')
                  .replace('{d}', `${weightChange > 0 ? '+' : ''}${num(weightChange)}`)
                  .replace('{u}', weightUnit)
                  .replace('{date}', formatLongDate(firstWeightEntry.date, language, { day: 'numeric', month: 'short' }))}
          </Meta>
        </Tile>
      </div>

      {/* Workouts Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-primary tracking-tight">
            {t('fitness.todaysExercises', "Today's Exercises & Workouts")}
          </h2>
          <span className="text-xs font-semibold text-secondary">{workouts.length} logged</span>
        </div>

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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {workouts.map((w) => (
              <Card
                key={w._id}
                hover
                bottomMeta={
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-secondary">
                    {w.trackingType === 'sets_reps' || w.sets > 0 ? (
                      <>
                        <Zap className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                        {w.sets} sets × {w.reps} reps{w.weight > 0 ? ` at ${w.weight} kg` : ''}
                      </>
                    ) : (
                      <>
                        <Activity className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                        {w.durationMinutes} minutes
                      </>
                    )}
                  </span>
                }
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditWorkout(w)}
                      className="icon-btn"
                      title="Edit Workout"
                      aria-label="Edit Workout"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkout(w._id)}
                      className="icon-btn icon-btn-danger"
                      title="Delete Workout"
                      aria-label="Delete Workout"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-3 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={TARGET_COLORS[w.target] || 'neutral'} size="sm" dot>
                      {w.target}
                    </Badge>
                    <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                      {w.caloriesBurned} kcal
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-primary tracking-tight">{w.name}</h4>


                  {w.notes && (
                    <p className="text-xs text-secondary font-medium leading-relaxed bg-subtle p-2 rounded-2xl">
                      {w.notes}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Body Metrics Trend & History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7">
        <Card
          hover
          title="Body measurements"
          subtitle="Your measurements over time"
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
                kg / cm
              </button>
              <button
                type="button"
                onClick={() => handleUnitSystemChange('imperial')}
                className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${unitSystem === 'imperial'
                  ? 'bg-surface text-primary '
                  : 'text-secondary hover:text-primary'
                  }`}
              >
                lbs / in
              </button>
            </div>
          }
        >
          {activeMetrics.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-xs text-secondary italic bg-subtle/50 rounded-[22px] border border-dashed border-theme mt-2 p-6 text-center">
              <Scale className="w-10 h-10 text-muted mb-2 stroke-1" />
              <p className="font-bold text-primary text-sm not-italic">No measurements yet</p>
              <p className="text-secondary mt-1 max-w-xs">
                Add your weight or a body measurement to see how it changes over time.
              </p>
              <Button
                variant="outline"
                size="sm"
                icon={Plus}
                onClick={openCreateMetricModal}
                className="mt-4"
              >
                Add a measurement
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
                  All ({activeMetrics.length})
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
                      <span>{cfg.label}</span>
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
                      <YAxis key={key} yAxisId={key} hide={selectedGraphMetric !== key} stroke="#888888" fontSize={12} tickLine={false} domain={['dataMin - 1', 'dataMax + 1']} />
                    ))}
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const fullDate = payload[0]?.payload?.fullDate || label;
                          return (
                            <div className="bg-subtle rounded-[22px] shadow-xl p-3 text-xs space-y-1.5 min-w-[180px]">
                              <span className="font-bold text-primary block pb-1 border-b border-subtle">
                                {formatDisplayDate(fullDate)}
                              </span>
                              <div className="space-y-1">
                                {payload.map((entry) => {
                                  const cfg = METRIC_CONFIG[entry.dataKey];
                                  if (!cfg || entry.value === null || entry.value === undefined) return null;
                                  const unit = unitSystem === 'imperial' ? cfg.unitImperial : cfg.unitMetric;
                                  return (
                                    <div key={entry.dataKey} className="flex items-center justify-between gap-3">
                                      <span className="flex items-center gap-1.5 font-medium text-secondary">
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
                                        {cfg.label}:
                                      </span>
                                      <span className="font-extrabold text-primary">
                                        {entry.value} {unit}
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
                    <Legend
                      formatter={(val) => <span className="text-xs font-semibold text-primary">{val}</span>}
                    />
                    {activeMetrics.map((key) => {
                      const cfg = METRIC_CONFIG[key];
                      const isVisible = selectedGraphMetric === 'all' || selectedGraphMetric === key;
                      if (!isVisible) return null;
                      const unit = unitSystem === 'imperial' ? cfg.unitImperial : cfg.unitMetric;
                      return (
                        <Line
                          key={key}
                          type="monotone"
                          dataKey={key}
                          name={`${cfg.label} (${unit})`}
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
          title="Past measurements"
          subtitle="Newest first"
          icon={Scale}
          action={
            <Button variant="ghost" size="xs" icon={Plus} onClick={openCreateMetricModal}>
              Log
            </Button>
          }
        >
          {bodyMetrics.length === 0 ? (
            <p className="text-xs text-secondary italic py-4">No measurements logged yet.</p>
          ) : (
            <div className="space-y-3 mt-1 max-h-[380px] overflow-y-auto pr-1">
              {bodyMetrics
                .slice()
                .reverse()
                .slice(0, 10)
                .map((m, idx) => (
                  <div
                    key={m._id || idx}
                    className="p-3.5 rounded-[22px] bg-subtle flex flex-col justify-between gap-2.5 transition-all hover:border-theme-strong"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary block">{formatDisplayDate(m.date)}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditMetric(m)}
                          className="icon-btn"
                          title="Edit Measurement"
                          aria-label="Edit Measurement"
                        >
                          <Edit2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMetric(m._id)}
                          className="icon-btn icon-btn-danger"
                          title="Delete Measurement"
                          aria-label="Delete Measurement"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[13px]">
                      {m.weightKg && (
                        <span className="px-2 py-0.5 rounded-xl bg-indigo-500/10 text-indigo-800 dark:text-indigo-400 font-bold">
                          Weight: {unitSystem === 'metric' ? `${m.weightKg} kg` : `${kgToLbs(m.weightKg)} lbs`}
                        </span>
                      )}
                      {m.heightCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-cyan-500/10 text-cyan-800 dark:text-cyan-400 font-semibold">
                          Height: {unitSystem === 'metric' ? `${m.heightCm} cm` : `${cmToIn(m.heightCm)} in`}
                        </span>
                      )}
                      {m.waistCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 font-semibold">
                          Waist: {unitSystem === 'metric' ? `${m.waistCm} cm` : `${cmToIn(m.waistCm)} in`}
                        </span>
                      )}
                      {m.bodyFatPercent !== undefined && m.bodyFatPercent !== null && (
                        <span className="px-2 py-0.5 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-400 font-semibold">
                          BF: {m.bodyFatPercent}%
                        </span>
                      )}
                      {m.chestCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-pink-500/10 text-pink-800 dark:text-pink-400 font-semibold">
                          Chest: {unitSystem === 'metric' ? `${m.chestCm} cm` : `${cmToIn(m.chestCm)} in`}
                        </span>
                      )}
                      {m.armCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-purple-500/10 text-purple-800 dark:text-purple-400 font-semibold">
                          Arms: {unitSystem === 'metric' ? `${m.armCm} cm` : `${cmToIn(m.armCm)} in`}
                        </span>
                      )}
                      {m.shouldersCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-blue-500/10 text-blue-800 dark:text-blue-400 font-semibold">
                          Shoulders: {unitSystem === 'metric' ? `${m.shouldersCm} cm` : `${cmToIn(m.shouldersCm)} in`}
                        </span>
                      )}
                      {m.hipsCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-teal-500/10 text-teal-800 dark:text-teal-400 font-semibold">
                          Hips: {unitSystem === 'metric' ? `${m.hipsCm} cm` : `${cmToIn(m.hipsCm)} in`}
                        </span>
                      )}
                      {m.thighsCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-orange-500/10 text-orange-800 dark:text-orange-400 font-semibold">
                          Thighs: {unitSystem === 'metric' ? `${m.thighsCm} cm` : `${cmToIn(m.thighsCm)} in`}
                        </span>
                      )}
                      {m.calvesCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-lime-500/10 text-lime-800 dark:text-lime-400 border border-lime-500/20 font-semibold">
                          Calves: {unitSystem === 'metric' ? `${m.calvesCm} cm` : `${cmToIn(m.calvesCm)} in`}
                        </span>
                      )}
                      {m.neckCm && (
                        <span className="px-2 py-0.5 rounded-xl bg-violet-500/10 text-violet-800 dark:text-violet-400 font-semibold">
                          Neck: {unitSystem === 'metric' ? `${m.neckCm} cm` : `${cmToIn(m.neckCm)} in`}
                        </span>
                      )}
                    </div>

                    {m.notes && (
                      <p className="text-[13px] text-secondary italic border-t border-subtle/80 pt-1.5">
                        "{m.notes}"
                      </p>
                    )}
                  </div>
                ))}
            </div>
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
                setWMet('');
              }}
              suggestions={wSuggestions}
              open={showWSuggestions}
              onOpenChange={setShowWSuggestions}
              onPick={handleSelectWorkoutType}
              loading={searchingSuggestions}
              custom={`${t('fitness.setCustomExercise')} “${wName.trim()}”`}
              onCustom={() => setSelectedWorkoutType({ name: wName.trim() })}
              renderItem={(wt) => (
                <span className="block min-w-0">
                  <span className="block text-sm font-semibold text-primary">{wt.name}</span>
                  <span className="block text-[13px] text-muted">
                    {t(`form.workoutTypes.${wt.target}`, wt.target || '')}
                    {' · '}
                    {wt.trackingType === 'duration'
                      ? `${num(wt.defaultDuration || 30)} ${t('common.minutes')}`
                      : `${num(wt.defaultSets || 3)} × ${num(wt.defaultReps || 10)}`}
                  </span>
                </span>
              )}
            />
            {!editingWorkoutId && (
              <Choices
                as="strip"
                value={wName}
                onChange={(name) => handleSelectWorkoutType(POPULAR_WORKOUT_STAPLES.find((s) => s.name === name))}
                options={POPULAR_WORKOUT_STAPLES.map((s) => s.name)}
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
              <NumberField label={`${t('fitness.weight')} (kg)`} stepBy={2.5} value={wWeight} onChange={setWWeight} placeholder={t('form.bodyweight')} className="col-span-2 sm:col-span-1" />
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
            unit={t('common.calories')}
            note={wCalories ? undefined : t('form.estimateNote').replace('{kg}', num(latestUserWeight))}
          >
            {wCalories && estimatedCalories > 0 && Number(wCalories) !== estimatedCalories && (
              <button type="button" onClick={() => setWCalories('')} className="mt-2 min-h-9 text-[13px] font-bold underline underline-offset-2 cursor-pointer">
                {t('form.useEstimate').replace('{n}', num(estimatedCalories))}
              </button>
            )}
          </Summary>

          <DateInput label={t('fitness.workoutDate')} value={wDate} onChange={setWDate} required />

          <More open={Boolean(wNotes)}>
            <NumberField label={t('fitness.customCalorieOverride')} unit={t('common.calories')} step="1" inputMode="numeric" value={wCalories} onChange={setWCalories} placeholder={String(estimatedCalories)} />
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

          <NumberField label={t('fitness.weight')} unit={weightUnit} stepBy={0.1} value={mWeight} onChange={setMWeight} inputClassName="!text-2xl !font-extrabold" placeholder={isImperial ? '154' : '70'} data-autofocus />

          <div className="grid grid-cols-2 gap-3">
            <NumberField label={t('fitness.height')} unit={isImperial ? 'in' : 'cm'} value={mHeight} onChange={setMHeight} />
            <NumberField label={t('fitness.bodyFat')} unit="%" max={100} value={mBodyFat} onChange={setMBodyFat} />
          </div>

          {liveBmi ? (
            <Summary tone="coral" label="BMI" value={num(liveBmi.bmi)} note={t(`form.bmi.${liveBmi.kind}`)} />
          ) : (
            <p className="text-[13px] text-muted">{t('form.bmiHint')}</p>
          )}

          <DateInput label={t('fitness.workoutDate')} value={mDate} onChange={setMDate} required />

          <More label={t('fitness.bodyDimensions')} open={Boolean(mNotes) || otherMeasurements.some(([, value]) => value !== '')}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {otherMeasurements.map(([key, value, onChange]) => (
                <NumberField key={key} label={t(`fitness.${key}`)} unit={isImperial ? 'in' : 'cm'} value={value} onChange={onChange} />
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
