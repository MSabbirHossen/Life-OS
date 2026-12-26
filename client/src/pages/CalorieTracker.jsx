import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { Card } from '../components/Card';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, NumberField, SuggestField, Summary } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import { DateInput } from '../components/DateInput';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { guestMealsOn, withDayTotals } from '../utils/mealTotals';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate } from '../utils/dateHelpers';
import {
  Utensils,
  Plus,
  Minus,
  Trash2,
  Edit2,
  PieChart as PieChartIcon,
  Calculator,
  BookOpen,
  ScanLine,
} from 'lucide-react';
import { FastingTimer } from '../components/FastingTimer';
import { getFastingStats, subscribeFastingUpdates } from '../utils/fastingService';
import {
  calculateMacroTargets,
  getSavedMacroSettings,
} from '../utils/calorieCalculator';
import { CalorieCalculatorModal } from '../components/CalorieCalculatorModal';
import { FoodScanModal } from '../components/FoodScanModal';
import { MacroDocumentationModal } from '../components/MacroDocumentationModal';
import { MacroBreakdownCard } from '../components/MacroBreakdownCard';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const POPULAR_STAPLES = [
  {
    name: 'Chicken Breast',
    category: 'Protein',
    unitType: 'gram',
    unit: 'gram',
    caloriesPer100g: 165,
    proteinPer100g: 31,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    source: 'USDA',
  },
  {
    name: 'Boiled Egg',
    category: 'Protein',
    unitType: 'piece',
    unit: 'piece',
    caloriesPerPiece: 72,
    proteinPerPiece: 6.3,
    carbsPerPiece: 0.4,
    fatPerPiece: 4.8,
    source: 'USDA',
  },
  {
    name: 'Brown Rice',
    category: 'Grains',
    unitType: 'gram',
    unit: 'gram',
    caloriesPer100g: 112,
    proteinPer100g: 2.6,
    carbsPer100g: 24,
    fatPer100g: 0.9,
    source: 'USDA',
  },
  {
    name: 'Banana',
    category: 'Fruits',
    unitType: 'piece',
    unit: 'piece',
    caloriesPerPiece: 105,
    proteinPerPiece: 1.3,
    carbsPerPiece: 27,
    fatPerPiece: 0.3,
    source: 'USDA',
  },
  {
    name: 'Oatmeal',
    category: 'Grains',
    unitType: 'gram',
    unit: 'gram',
    caloriesPer100g: 389,
    proteinPer100g: 16.9,
    carbsPer100g: 66.3,
    fatPer100g: 6.9,
    source: 'USDA',
  },
  {
    name: 'Avocado',
    category: 'Healthy Fats',
    unitType: 'piece',
    unit: 'piece',
    caloriesPerPiece: 240,
    proteinPerPiece: 3,
    carbsPerPiece: 12,
    fatPerPiece: 22,
    source: 'USDA',
  },
];

const UNITS = ['piece', 'gram', 'ml', 'cup', 'bowl', 'tablespoon', 'teaspoon'];
// Grams and ml are counted per 100, everything else per one.
const isPer100 = (unit) => ['gram', 'g', 'ml'].includes(unit);
const MACRO_COLORS = ['#6366F1', '#10B981', '#F59E0B']; // Protein (Indigo), Carbs (Emerald), Fat (Amber)

export const CalorieTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();


  const [savedMeals, setMeals] = useState(() => getLocalCache(`/meals?date=${activeDate}`)?.data || []);
  const [savedSummary, setSummary] = useState(() => getLocalCache(`/summary?date=${activeDate}`)?.data || {
    caloriesConsumed: 0,
    dailyCalorieGoal: 2000,
    remainingCalories: 2000,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    waterGlasses: 0,
    waterMl: 0,
  });
  // The server adds up a user's meals; a guest's are added up here.
  const meals = useMemo(() => (user ? savedMeals : guestMealsOn(savedMeals, activeDate)), [user, savedMeals, activeDate]);
  const summary = useMemo(() => (user ? savedSummary : withDayTotals(savedSummary, meals)), [user, savedSummary, meals]);
  const [fastingStats, setFastingStats] = useState(() => getFastingStats());
  const [macroSettings, setMacroSettings] = useState(() => getSavedMacroSettings());
  const [showCalculatorModal, setShowCalculatorModal] = useState(false);
  const [showDocsModal, setShowDocsModal] = useState(false);
  const [loading, setLoading] = useState(() => !getLocalCache(`/meals?date=${activeDate}`));
  const [frequentFoods, setFrequentFoods] = useState(POPULAR_STAPLES);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMealId, setEditingMealId] = useState(null);
  const [scanFor, setScanFor] = useState(null); // { date, mealType } while the food scanner is open

  // Form & Autocomplete State
  const [formMealType, setFormMealType] = useState('Breakfast');
  const [formDate, setFormDate] = useState(activeDate);

  // Meal Item inputs
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('piece');
  const [calPerUnit, setCalPerUnit] = useState(100);
  const [proteinPerUnit, setProteinPerUnit] = useState(5);
  const [carbsPerUnit, setCarbsPerUnit] = useState(10);
  const [fatPerUnit, setFatPerUnit] = useState(2);

  // Autocomplete Suggestions
  const [otherItems, setOtherItems] = useState([]); // The rest of a meal that has several foods
  const [selectedFoodItem, setSelectedFoodItem] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingSuggestions, setSearchingSuggestions] = useState(false);

  const fetchFrequentFoods = useCallback(async () => {
    try {
      const res = await api.get('/food-items/frequent');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setFrequentFoods(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch frequent foods', err);
    }
  }, []);

  const fetchData = useCallback(async (showLoading = true) => {
    const hasCache = getLocalCache(`/meals?date=${activeDate}`);
    if (showLoading && !hasCache) setLoading(true);

    try {
      const [mealsRes, summaryRes] = await Promise.all([
        api.get(`/meals?date=${activeDate}`),
        api.get(`/summary?date=${activeDate}`),
      ]);
      setLocalCache(`/meals?date=${activeDate}`, mealsRes.data || []);
      setLocalCache(`/summary?date=${activeDate}`, summaryRes.data || {});

      setMeals(mealsRes.data || []);
      setSummary(summaryRes.data || {});
      fetchFrequentFoods();
    } catch (err) {
      console.error('Failed to fetch calorie tracker data', err);
    } finally {
      setLoading(false);
    }
  }, [activeDate, fetchFrequentFoods]);

  useEffect(() => {
    fetchData(true);
    fetchFrequentFoods();
  }, [fetchData, fetchFrequentFoods]);

  // Subscribe to live Intermittent Fasting (IF) count and streak updates
  useEffect(() => {
    const unsub = subscribeFastingUpdates((payload) => {
      if (payload?.stats) setFastingStats(payload.stats);
      else if (payload) setFastingStats(payload);
    });
    return unsub;
  }, []);

  // Subscribe to live macro settings updates
  useEffect(() => {
    const handleMacroUpdate = (e) => {
      if (e.detail) setMacroSettings(e.detail);
    };
    window.addEventListener('lifeos_macro_updated', handleMacroUpdate);
    return () => window.removeEventListener('lifeos_macro_updated', handleMacroUpdate);
  }, []);

  // Compute live target macros based on daily calorie goal & selected split
  const currentMacroTargets = useMemo(() => {
    return calculateMacroTargets(
      summary.dailyCalorieGoal || 2000,
      macroSettings.presetId || 'balanced',
      macroSettings.customSplits
    );
  }, [summary.dailyCalorieGoal, macroSettings]);

  // Autocomplete Food Item Search
  useEffect(() => {
    if (!itemName.trim() || itemName.length < 2 || selectedFoodItem) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    let stale = false;
    setSearchingSuggestions(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/food-items/search?q=${encodeURIComponent(itemName.trim())}`);
        if (stale) return;
        setSuggestions(res.data || []);
        setShowSuggestions(true);
      } catch (err) {
        console.error('Failed food item search', err);
      } finally {
        if (!stale) setSearchingSuggestions(false);
      }
    }, 150);

    return () => {
      stale = true;
      clearTimeout(timer);
      setSearchingSuggestions(false);
    };
  }, [itemName, selectedFoodItem]);

  const handleSelectFoodItem = (item) => {
    setSelectedFoodItem(item);
    setItemName(item.name);
    const itemUnit = item.unit || item.unitType || 'piece';
    setUnit(itemUnit === 'g' ? 'gram' : itemUnit);
    setQuantity(isPer100(itemUnit) ? '100' : '1');

    const isGramOrMl = itemUnit === 'gram' || itemUnit === 'g' || itemUnit === 'ml';
    const cal = item.caloriesPerUnit !== undefined
      ? Number(item.caloriesPerUnit)
      : isGramOrMl
        ? Number(item.caloriesPer100g ?? 100)
        : Number(item.caloriesPerPiece ?? 100);

    const p = item.proteinPerUnit !== undefined
      ? Number(item.proteinPerUnit)
      : isGramOrMl
        ? Number(item.proteinPer100g ?? 0)
        : Number(item.proteinPerPiece ?? 0);

    const c = item.carbsPerUnit !== undefined
      ? Number(item.carbsPerUnit)
      : isGramOrMl
        ? Number(item.carbsPer100g ?? 0)
        : Number(item.carbsPerPiece ?? 0);

    const f = item.fatPerUnit !== undefined
      ? Number(item.fatPerUnit)
      : isGramOrMl
        ? Number(item.fatPer100g ?? 0)
        : Number(item.fatPerPiece ?? 0);

    setCalPerUnit(cal);
    setProteinPerUnit(p);
    setCarbsPerUnit(c);
    setFatPerUnit(f);
    setShowSuggestions(false);
  };

  const handleUnitChange = (newUnit) => {
    setUnit(newUnit);
    // 100 grams must not become 100 pieces.
    if (isPer100(newUnit) !== isPerHundred) setQuantity(isPer100(newUnit) ? '100' : '1');
    const isNewGramOrMl = newUnit === 'gram' || newUnit === 'g' || newUnit === 'ml';

    if (selectedFoodItem) {
      if (isNewGramOrMl && selectedFoodItem.caloriesPer100g !== undefined) {
        setCalPerUnit(Number(selectedFoodItem.caloriesPer100g) || 100);
        setProteinPerUnit(Number(selectedFoodItem.proteinPer100g) || 0);
        setCarbsPerUnit(Number(selectedFoodItem.carbsPer100g) || 0);
        setFatPerUnit(Number(selectedFoodItem.fatPer100g) || 0);
      } else if (!isNewGramOrMl && selectedFoodItem.caloriesPerPiece !== undefined) {
        setCalPerUnit(Number(selectedFoodItem.caloriesPerPiece) || 100);
        setProteinPerUnit(Number(selectedFoodItem.proteinPerPiece) || 0);
        setCarbsPerUnit(Number(selectedFoodItem.carbsPerPiece) || 0);
        setFatPerUnit(Number(selectedFoodItem.fatPerPiece) || 0);
      }
    }
  };

  const openCreateModal = (mealType = 'Breakfast') => {
    setEditingMealId(null);
    setFormMealType(mealType);
    setFormDate(activeDate);
    setItemName('');
    setQuantity('');
    setUnit('gram');
    setCalPerUnit('');
    setProteinPerUnit('');
    setCarbsPerUnit('');
    setFatPerUnit('');
    setOtherItems([]);
    setSelectedFoodItem(null);
    setShowSuggestions(false);
    setIsModalOpen(true);
  };

  const handleEditMeal = (meal) => {
    setEditingMealId(meal._id);
    setFormMealType(meal.mealType || 'Breakfast');
    setFormDate(meal.date || activeDate);
    if (meal.items && meal.items.length > 0) {
      const first = meal.items[0];
      setItemName(first.name || '');
      setQuantity(first.quantity ?? '');
      const u = first.unit || 'gram';
      setUnit(u);
      const factor = isPer100(u) ? (first.quantity || 100) / 100 : (first.quantity || 1);
      setCalPerUnit(first.calories ? Math.round((first.calories / factor) * 10) / 10 : 0);
      setProteinPerUnit(first.protein ? Math.round((first.protein / factor) * 10) / 10 : 0);
      setCarbsPerUnit(first.carbs ? Math.round((first.carbs / factor) * 10) / 10 : 0);
      setFatPerUnit(first.fat ? Math.round((first.fat / factor) * 10) / 10 : 0);
    } else {
      setItemName('');
      setQuantity('');
      setUnit('gram');
      setCalPerUnit('');
      setProteinPerUnit('');
      setCarbsPerUnit('');
      setFatPerUnit('');
    }
    setOtherItems(meal.items?.slice(1) || []);
    // Don't search until the name changes.
    setSelectedFoodItem({ name: meal.items?.[0]?.name || '' });
    setShowSuggestions(false);
    setIsModalOpen(true);
  };

  // Check if current unit is scaled per 100 units (grams or ml)
  const isPerHundred = isPer100(unit);

  // Computed Atwater calories from macros
  const atwaterCalculatedCalories = useMemo(() => {
    const p = Number(proteinPerUnit) || 0;
    const c = Number(carbsPerUnit) || 0;
    const f = Number(fatPerUnit) || 0;
    if (p === 0 && c === 0 && f === 0) return 0;
    return Math.round(p * 4 + c * 4 + f * 9);
  }, [proteinPerUnit, carbsPerUnit, fatPerUnit]);

  // Effective calories per unit (custom or Atwater fallback)
  const effectiveCalPerUnit = useMemo(() => {
    if (calPerUnit !== '' && Number(calPerUnit) >= 0) {
      return Number(calPerUnit);
    }
    return atwaterCalculatedCalories || 0;
  }, [calPerUnit, atwaterCalculatedCalories]);

  // Live computed total calories and macros for current item
  const liveItemCalories = useMemo(() => {
    const q = quantity === '' ? (isPerHundred ? 100 : 1) : Number(quantity) || 0;
    const factor = isPerHundred ? q / 100 : q;
    return Math.round(effectiveCalPerUnit * factor * 10) / 10;
  }, [effectiveCalPerUnit, quantity, isPerHundred]);

  const liveItemProtein = useMemo(() => {
    const q = quantity === '' ? (isPerHundred ? 100 : 1) : Number(quantity) || 0;
    const factor = isPerHundred ? q / 100 : q;
    return Math.round((Number(proteinPerUnit) || 0) * factor * 10) / 10;
  }, [proteinPerUnit, quantity, isPerHundred]);

  const liveItemCarbs = useMemo(() => {
    const q = quantity === '' ? (isPerHundred ? 100 : 1) : Number(quantity) || 0;
    const factor = isPerHundred ? q / 100 : q;
    return Math.round((Number(carbsPerUnit) || 0) * factor * 10) / 10;
  }, [carbsPerUnit, quantity, isPerHundred]);

  const liveItemFat = useMemo(() => {
    const q = quantity === '' ? (isPerHundred ? 100 : 1) : Number(quantity) || 0;
    const factor = isPerHundred ? q / 100 : q;
    return Math.round((Number(fatPerUnit) || 0) * factor * 10) / 10;
  }, [fatPerUnit, quantity, isPerHundred]);

  const quickPortions = isPerHundred ? [50, 100, 150, 200, 250, 300] : [0.5, 1, 1.5, 2, 3, 4];
  const perUnit = (u) => t(isPer100(u) ? 'form.per100' : 'form.perOne').replace('{unit}', t(`form.units.${u}`, u));
  const unitName = t(`form.units.${unit}`, unit);

  const handleAddMeal = async () => {
    if (!itemName.trim()) return;

    const finalQuantity = quantity === '' ? (isPerHundred ? 100 : 1) : Number(quantity) || 1;
    const payload = {
      date: formDate,
      mealType: formMealType,
      items: [
        {
          name: itemName.trim(),
          quantity: finalQuantity,
          unit,
          caloriesPerUnit: effectiveCalPerUnit,
          proteinPerUnit: Number(proteinPerUnit) || 0,
          carbsPerUnit: Number(carbsPerUnit) || 0,
          fatPerUnit: Number(fatPerUnit) || 0,
          calories: liveItemCalories,
          protein: liveItemProtein,
          carbs: liveItemCarbs,
          fat: liveItemFat,
        },
        ...otherItems,
      ],
    };

    if (!user) {
      const mockMeal = {
        _id: editingMealId || `guest-meal-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingMealId) {
        setMeals((prev) => prev.map((m) => (m._id === editingMealId ? mockMeal : m)));
        notifyGuestAction('Meal', 'updated');
      } else {
        setMeals((prev) => [mockMeal, ...prev]);
        notifyGuestAction('Meal', 'logged');
      }
      setIsModalOpen(false);
      setEditingMealId(null);
      return;
    }

    try {
      if (editingMealId) {
        const res = await api.put(`/meals/${editingMealId}`, payload);
        setIsModalOpen(false);
        setEditingMealId(null);
        if (res.data) {
          setMeals((prev) =>
            prev.map((m) => (m._id === editingMealId ? res.data : m))
          );
        }
        notifyUpdated('Meal');
      } else {
        const res = await api.post('/meals', payload);
        setIsModalOpen(false);
        if (res.data) {
          setMeals((prev) => [res.data, ...prev]);
        }
        notifyCreated('Meal');
      }
      fetchData(false);
    } catch (err) {
      console.error('Failed to save meal', err);
      notifyError(err, 'Failed to save meal');
    }
  };

  // Instant 0ms Optimistic Water Action
  const handleWaterAction = async (delta) => {
    const newGlasses = Math.max(0, (summary.waterGlasses || 0) + delta);
    const newMl = newGlasses * 250;

    // Optimistically update counter immediately
    setSummary((prev) => ({
      ...prev,
      waterGlasses: newGlasses,
      waterMl: newMl,
    }));

    if (!user) {
      notifyGuestAction('Water', delta > 0 ? 'added' : 'removed');
      return;
    }

    try {
      await api.post('/water', { date: activeDate, increment: delta });
      showSuccessToast(
        delta > 0 ? 'Glass added' : 'Glass removed',
        'Hydration Log'
      );
      fetchData(false);
    } catch (err) {
      console.error('Failed to update water', err);
      notifyError(err, 'Failed to update water');
      fetchData(false);
    }
  };

  const handleDeleteMeal = async (mealId) => {
    const isConfirmed = await confirmDelete('meal', meals.find((m) => m._id === mealId)?.items?.map((item) => item.name).join(', '));
    if (!isConfirmed) return;

    setMeals((prev) => prev.filter((m) => m._id !== mealId));

    if (!user) {
      notifyGuestAction('Meal', 'deleted');
      return;
    }

    try {
      await api.delete(`/meals/${mealId}`);
      notifyDeleted('Meal');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete meal', err);
      notifyError(err, 'Failed to delete meal');
      fetchData(false);
    }
  };


  const consumed = summary.caloriesConsumed || 0;
  const goal = summary.dailyCalorieGoal || 2000;
  const isOver = consumed > goal;
  const proteinTarget = currentMacroTargets?.targetGrams?.protein || 0;

  const macroData = [
    { name: 'Protein', value: summary.totalProtein || 0 },
    { name: 'Carbs', value: summary.totalCarbs || 0 },
    { name: 'Fat', value: summary.totalFat || 0 },
  ].filter((m) => m.value > 0);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('body.nutritionTitle', 'Nutrition')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <>
            <button type="button" onClick={() => setScanFor({ date: activeDate, mealType: 'Breakfast' })} className={`${pill.base} ${pill.surface} rounded-full`}>
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              {t('foodScan.button')}
            </button>
            <button type="button" onClick={() => openCreateModal('Breakfast')} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('calories.logMeal', 'Log Meal')}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Calories against goal */}
        <Tile tone="indigo" title={t('body.calories', 'Calories')} className="col-span-2 lg:row-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big className="text-[3rem]">{num(consumed)}</Big>
            <Meta className="pb-1">/ {num(goal)} kcal</Meta>
          </div>
          <Bar value={consumed / goal} color={isOver ? '#D4562A' : 'var(--color-accent)'} height={14} label={t('body.calories', 'Calories')} />
          <p className="font-heading text-xl font-bold leading-snug">
            {isOver
              ? t('body.over', '{n} kcal over your goal').replace('{n}', num(consumed - goal))
              : t('body.remaining', '{n} kcal left today').replace('{n}', num(goal - consumed))}
          </p>
          <div className="flex flex-wrap gap-2 mt-auto">
            <button type="button" onClick={() => setShowCalculatorModal(true)} className={`${pill.base} ${pill.surface}`}>
              <Calculator className="w-4 h-4" aria-hidden="true" />
              {t('body.setBudget', 'Set my budget')}
            </button>
            <button type="button" onClick={() => setShowDocsModal(true)} className={`${pill.base} ${pill.surface}`}>
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              {t('body.howItWorks', 'How it works')}
            </button>
          </div>
        </Tile>

        {/* Protein */}
        <Tile tone="coral" title={t('body.protein', 'Protein')}>
          <Big>{num(summary.totalProtein)}g</Big>
          <Bar value={proteinTarget ? (summary.totalProtein || 0) / proteinTarget : 0} color="#D4562A" label={t('body.protein', 'Protein')} />
          <Meta>{t('body.ofTarget', 'of {n}g target').replace('{n}', num(proteinTarget))}</Meta>
        </Tile>

        {/* Intermittent fasting record */}
        <Tile title={t('body.ifFasts', 'IF fasts')}>
          <Big>{num(fastingStats.completedCount)}</Big>
          <Meta className="mt-auto text-muted">
            {t('body.ifHint', '{s}-day streak · {p} partial').replace('{s}', num(fastingStats.streak)).replace('{p}', num(fastingStats.partialCount))}
          </Meta>
        </Tile>

        {/* Water */}
        <Tile tone="teal" title={t('body.water', 'Water')} className="col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Big>{(summary.waterGlasses === 1 ? t('body.glassOne', '{n} glass') : t('body.glasses', '{n} glasses')).replace('{n}', num(summary.waterGlasses))}</Big>
              <Meta>{num(summary.waterMl)} ml</Meta>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleWaterAction(-1)}
                disabled={!summary.waterGlasses || summary.waterGlasses <= 0}
                className={`${pill.base} ${pill.surface} w-11 px-0 disabled:opacity-40 disabled:cursor-not-allowed`}
                aria-label={t('body.removeGlass', 'Remove a glass')}
                title={t('body.removeGlass', 'Remove a glass')}
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => handleWaterAction(1)} className={`${pill.base} ${pill.teal}`}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                {t('body.addGlass', 'Glass')}
              </button>
            </div>
          </div>
          <div className="flex gap-1.5 flex-wrap" aria-hidden="true">
            {Array.from({ length: Math.max(8, summary.waterGlasses || 0) }).map((_, idx) => (
              <span
                key={idx}
                className={`w-4 h-7 rounded-lg transition-colors ${idx < (summary.waterGlasses || 0) ? 'bg-[#0F7A6B]' : 'bg-[color-mix(in_srgb,currentColor_16%,transparent)]'}`}
              />
            ))}
          </div>
        </Tile>
      </div>

      {/* Macronutrient Budget & Intake Breakdown (Taken vs Yet to Take) */}
      <MacroBreakdownCard
        summary={summary}
        macroTargets={currentMacroTargets}
        onOpenCalculator={() => setShowCalculatorModal(true)}
        onOpenDocs={() => setShowDocsModal(true)}
      />

      {/* Dynamic Intermittent Fasting Timer */}
      <FastingTimer />

      {/* Macronutrient Chart & Meal Log Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7">
        {/* Macro donut. Phones skip it: the macro cards above say the same. */}
        <div className="hidden lg:block">
        <Card hover title="Macros" subtitle="Protein, carbs and fat" icon={PieChartIcon}>
          {macroData.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-xs text-secondary italic bg-subtle/50 rounded-2xl border border-dashed border-theme mt-2">
              <PieChartIcon className="w-7 h-7 text-muted mb-1 stroke-1" />
              No protein, carbs or fat logged today.
            </div>
          ) : (
            <div className="h-52 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={macroData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {macroData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={MACRO_COLORS[index % MACRO_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`${val}g`, 'Amount']}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend formatter={(val) => <span className="text-[13px] font-semibold text-primary">{val}</span>} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        </div>

        {/* Meals List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-primary tracking-tight">Today's Meals</h2>
            <span className="text-xs font-semibold text-secondary">{meals.length} {meals.length === 1 ? 'meal' : 'meals'}</span>
          </div>

          {loading ? (
            <LoadingScreen fullScreen={false} size="md" />
          ) : meals.length === 0 ? (
            <EmptyState
              icon={Utensils}
              title="No meals logged today"
              description="Add a meal to see your calories and macros."
              actionText="Log Meal"
              onAction={() => openCreateModal('Breakfast')}
            />
          ) : (
            <div className="space-y-3.5">
              {meals.map((meal) => (
                <Card
                  key={meal._id}
                  hover
                  bottomAction={
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditMeal(meal)}
                        className="icon-btn"
                        title="Edit Meal"
                        aria-label="Edit Meal"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMeal(meal._id)}
                        className="icon-btn icon-btn-danger"
                        title="Delete Meal"
                        aria-label="Delete Meal"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  }
                >
                  <div className="space-y-3 pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="primary" size="sm" dot>
                        {meal.mealType}
                      </Badge>
                      <span className="text-sm font-extrabold text-primary">
                        {meal.totalCalories} kcal
                      </span>
                    </div>

                    {/* Meal Items List */}
                    <div className="space-y-1.5 pt-1">
                      {meal.items?.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 text-[13px] p-2.5 rounded-2xl bg-subtle"
                        >
                          <span className="font-bold text-primary">
                            {item.quantity} {item.unit} {item.name}
                          </span>
                          <span className="text-secondary font-semibold">
                            {item.calories} kcal · protein {item.protein}g · carbs {item.carbs}g · fat {item.fat}g
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Log / Edit Meal Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingMealId ? t('calories.editMeal') : t('calories.logMeal')}
        subtitle={editingMealId ? undefined : t('calories.logMealSubtitle')}
        icon={Utensils}
        tone="coral"
        size="md"
      >
        <ModalForm onSubmit={handleAddMeal}>
          <Choices
            label={t('calories.mealType')}
            as="segment"
            value={formMealType}
            onChange={setFormMealType}
            options={MEAL_TYPES.map((type) => ({ value: type, label: t(`calories.${type.toLowerCase()}`, type) }))}
          />

          <div className="flex flex-col gap-2.5">
            <SuggestField
              label={t('calories.foodSearch')}
              action={
                !editingMealId && (
                  <LabelAction
                    onClick={() => {
                      setIsModalOpen(false);
                      setScanFor({ date: formDate, mealType: formMealType });
                    }}
                  >
                    <ScanLine className="w-4 h-4" aria-hidden="true" />
                    {t('foodScan.button')}
                  </LabelAction>
                )
              }
              search
              required
              data-autofocus
              placeholder={t('calories.searchFoodPlaceholder')}
              value={itemName}
              onChange={(text) => {
                setItemName(text);
                setSelectedFoodItem(null);
              }}
              suggestions={suggestions}
              open={showSuggestions}
              onOpenChange={setShowSuggestions}
              onPick={handleSelectFoodItem}
              loading={searchingSuggestions}
              custom={`${t('calories.setCustomNutrition')} “${itemName.trim()}”`}
              onCustom={() => setSelectedFoodItem({ name: itemName.trim() })}
              renderItem={(food) => (
                <span className="block min-w-0">
                  <span className="block text-sm font-semibold text-primary">{food.name}</span>
                  <span className="block text-[13px] text-muted">
                    {num(food.caloriesPerUnit || 0)} {t('common.calories')} {perUnit(food.unitType || 'piece')}
                  </span>
                </span>
              )}
            />
            {!editingMealId && (
              <Choices
                as="strip"
                value={itemName}
                onChange={(name) => handleSelectFoodItem(frequentFoods.find((food) => food.name === name))}
                options={frequentFoods.map((food) => food.name)}
              />
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-3">
              <NumberField label={t('calories.quantity')} min={0.1} stepBy={isPerHundred ? 10 : 0.5} required value={quantity} onChange={setQuantity} placeholder={isPerHundred ? '100' : '1'} />
              <Field label={t('calories.measurementUnit')}>
                <select value={unit} onChange={(e) => handleUnitChange(e.target.value)} className="select-base">
                  {[...new Set([...UNITS, unit])].map((u) => <option key={u} value={u}>{t(`form.units.${u}`, u)}</option>)}
                </select>
              </Field>
            </div>
            <Choices as="strip" value={Number(quantity)} onChange={(q) => setQuantity(String(q))} options={quickPortions.map((q) => ({ value: q, label: num(q) }))} />
          </div>

          <div className="p-4 rounded-[20px] bg-subtle flex flex-col gap-3">
            <p className="text-sm font-semibold text-secondary">
              {t('calories.nutritionalBaseline')} <span className="font-normal text-muted">({perUnit(unit)})</span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <NumberField label={t('calories.caloriesLabel')} value={calPerUnit} onChange={setCalPerUnit} placeholder={String(atwaterCalculatedCalories)} />
              <NumberField label={t('calories.protein')} unit="g" value={proteinPerUnit} onChange={setProteinPerUnit} placeholder="0" />
              <NumberField label={t('calories.carbs')} unit="g" value={carbsPerUnit} onChange={setCarbsPerUnit} placeholder="0" />
              <NumberField label={t('calories.fat')} unit="g" value={fatPerUnit} onChange={setFatPerUnit} placeholder="0" />
            </div>
            {calPerUnit !== '' && atwaterCalculatedCalories > 0 && Math.abs(Number(calPerUnit) - atwaterCalculatedCalories) > atwaterCalculatedCalories * 0.15 && (
              <LabelAction onClick={() => setCalPerUnit(String(atwaterCalculatedCalories))}>
                {t('form.workedOut').replace('{n}', num(atwaterCalculatedCalories))}
              </LabelAction>
            )}
          </div>

          <Summary
            tone="coral"
            label={`${t('calories.calculatedPortion')} (${num(Number(quantity) || (isPerHundred ? 100 : 1))} ${unitName})`}
            value={num(liveItemCalories)}
            unit={t('common.calories')}
            note={`${t('calories.protein')} ${num(liveItemProtein)} g · ${t('calories.carbs')} ${num(liveItemCarbs)} g · ${t('calories.fat')} ${num(liveItemFat)} g`}
          />

          <DateInput label={t('calories.mealDate')} value={formDate} onChange={setFormDate} required />

          <ModalFooter submitLabel={editingMealId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* Food photo scanner: nothing is logged until the user confirms the estimate */}
      {scanFor && (
        <FoodScanModal
          user={user}
          initialDate={scanFor.date}
          initialMealType={scanFor.mealType}
          onClose={() => setScanFor(null)}
          onSaved={(done) => {
            if (done) {
              setScanFor(null);
              notifyCreated('Meal', t('foodScan.added'));
            }
            fetchData(false);
          }}
        />
      )}

      {/* Body Calorie Budget & Macro Calculator Modal */}
      <CalorieCalculatorModal
        isOpen={showCalculatorModal}
        onClose={() => setShowCalculatorModal(false)}
        onApplied={(result) => {
          setSummary((prev) => ({
            ...prev,
            dailyCalorieGoal: result.budgetKcal,
            remainingCalories: Math.max(0, result.budgetKcal - (prev.caloriesConsumed || 0)),
          }));
        }}
        onOpenDocs={() => {
          setShowCalculatorModal(false);
          setShowDocsModal(true);
        }}
      />

      {/* Macronutrient & Calorie Science Documentation Modal */}
      <MacroDocumentationModal
        isOpen={showDocsModal}
        onClose={() => setShowDocsModal(false)}
      />
    </div>
  );
};

export default CalorieTracker;
