import {
  Home,
  Moon,
  Sprout,
  HeartPulse,
  Wallet,
  BookOpen,
  BarChart3,
  CheckSquare,
  GraduationCap,
  Timer,
  Utensils,
  Dumbbell,
  PenLine,
  CalendarDays,
} from 'lucide-react';
import { DOWNLOAD_PATH } from './appDownload';

// The seven spaces of Life OS. Each space groups one or more existing pages;
// the first route is where the space opens. Labels are translation keys with
// English fallbacks.
export const SPACES = [
  {
    id: 'today',
    labelKey: 'spaces.today',
    fallback: 'Today',
    icon: Home,
    routes: [
      { path: '/dashboard', labelKey: 'subnav.today', fallback: 'Today' },
      // Its own month, week and day buttons replace the day picker.
      { path: '/calendar', labelKey: 'subnav.calendar', fallback: 'Calendar', ownDates: true },
    ],
  },
  {
    id: 'deen',
    labelKey: 'spaces.deen',
    fallback: 'Deen',
    icon: Moon,
    routes: [
      { path: '/islamic', labelKey: 'subnav.islamic', fallback: 'Salah & Quran' },
      // This and qada are not about a day, so no day picker.
      { path: '/reflect', labelKey: 'subnav.reflect', fallback: 'Verse & hadith', ownDates: true },
      { path: '/qada-matrix', labelKey: 'subnav.qada', fallback: 'Qada', ownDates: true },
      { path: '/islamic-fasting', labelKey: 'subnav.fasting', fallback: 'Fasting' },
    ],
  },
  {
    id: 'growth',
    labelKey: 'spaces.growth',
    fallback: 'Growth',
    icon: Sprout,
    routes: [
      { path: '/habits', labelKey: 'subnav.habits', fallback: 'Habits' },
      { path: '/goals', labelKey: 'subnav.goals', fallback: 'Goals' },
      { path: '/time-tracker', labelKey: 'subnav.focus', fallback: 'Focus' },
      { path: '/study', labelKey: 'subnav.study', fallback: 'Study' },
    ],
  },
  {
    id: 'body',
    labelKey: 'spaces.body',
    fallback: 'Body',
    icon: HeartPulse,
    routes: [
      { path: '/fitness', labelKey: 'subnav.fitness', fallback: 'Fitness' },
      // Shows whole weeks, so no day picker.
      { path: '/planner', labelKey: 'subnav.planner', fallback: 'Plan', ownDates: true },
      { path: '/calories', labelKey: 'subnav.nutrition', fallback: 'Nutrition' },
    ],
  },
  {
    id: 'money',
    labelKey: 'spaces.money',
    fallback: 'Money',
    icon: Wallet,
    routes: [{ path: '/finance', labelKey: 'subnav.money', fallback: 'Money' }],
  },
  {
    id: 'journal',
    labelKey: 'spaces.journal',
    fallback: 'Journal',
    icon: BookOpen,
    routes: [{ path: '/journal', labelKey: 'subnav.journal', fallback: 'Journal' }],
  },
  {
    id: 'insights',
    labelKey: 'spaces.insights',
    fallback: 'Insights',
    icon: BarChart3,
    routes: [{ path: '/reports', labelKey: 'subnav.insights', fallback: 'Insights' }],
  },
];

export const spacePath = (space) => space.routes[0].path;

// The space a URL belongs to, or null for pages outside the seven spaces
// (Settings, Developer info, Get the app, More).
export const getSpaceForPath = (pathname) =>
  SPACES.find((space) => space.routes.some((r) => pathname === r.path || pathname.startsWith(`${r.path}/`))) || null;

// Spaces reached from the phone's More tab instead of a tab of their own.
export const MORE_SPACE_IDS = ['body', 'money', 'journal', 'insights'];

// Paths that light up the phone's More tab.
export const MORE_PATHS = ['/more', '/settings', '/developer', DOWNLOAD_PATH];

// The Log sheet's quick actions. ?new=1 opens the form too (hooks/useNewEntry.js);
// prayers and habits are ticked on their page.
export const LOG_ACTIONS = [
  { id: 'event', path: '/calendar?new=1', icon: CalendarDays, labelKey: 'log.event', fallback: 'Event' },
  { id: 'prayer', path: '/islamic', icon: Moon, labelKey: 'log.prayer', fallback: 'Prayer' },
  { id: 'habit', path: '/habits', icon: CheckSquare, labelKey: 'log.habit', fallback: 'Habit' },
  { id: 'study', path: '/study?new=1', icon: GraduationCap, labelKey: 'log.study', fallback: 'Study' },
  { id: 'focus', path: '/time-tracker?new=1', icon: Timer, labelKey: 'log.focus', fallback: 'Focus' },
  { id: 'meal', path: '/calories?new=1', icon: Utensils, labelKey: 'log.meal', fallback: 'Meal' },
  { id: 'workout', path: '/fitness?new=1', icon: Dumbbell, labelKey: 'log.workout', fallback: 'Workout' },
  { id: 'expense', path: '/finance?new=1', icon: Wallet, labelKey: 'log.expense', fallback: 'Expense' },
  { id: 'journal', path: '/journal?new=1', icon: PenLine, labelKey: 'log.journal', fallback: 'Journal' },
];
