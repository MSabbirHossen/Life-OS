import React from 'react';
import { Card } from './Card';
import { Button } from './Button';
import { Badge } from './Badge';
import { PieChart as PieChartIcon, Calculator, BookOpen, CheckCircle2, Flame } from 'lucide-react';
import { computeMacroProgress } from '../utils/calorieCalculator';
import { useLanguage } from '../context/LanguageContext';

const MACROS = [
  {
    id: 'protein',
    kcal: 4,
    badge: 'cerulean',
    box: 'bg-[#4B3FD1]/5 dark:bg-[#4B3FD1]/15 border border-[#4B3FD1]/25 dark:border-[#4B3FD1]/40 hover:border-[#4B3FD1]/50',
    dot: 'bg-[#4B3FD1]',
    text: 'text-[#2B2380] dark:text-[#C9C2FB]',
    chip: 'bg-[#4B3FD1]/15 border border-[#4B3FD1]/30',
    bar: 'bg-accent',
    barOver: 'bg-[#7B6FF0]',
    line: 'border-[#4B3FD1]/20',
  },
  {
    id: 'carbs',
    kcal: 4,
    badge: 'emerald',
    box: 'bg-emerald-500/5 dark:bg-emerald-950/20 dark:border-emerald-500/40 hover:border-emerald-500/50',
    dot: 'bg-emerald-500',
    text: 'text-emerald-900 dark:text-emerald-300',
    chip: 'bg-emerald-500/15',
    bar: 'bg-[var(--color-success)]',
    barOver: 'bg-amber-500',
    line: 'border-emerald-500/20',
  },
  {
    id: 'fat',
    kcal: 9,
    badge: 'amber',
    box: 'bg-amber-500/5 dark:bg-amber-950/20 dark:border-amber-500/40 hover:border-amber-500/50',
    dot: 'bg-amber-500',
    text: 'text-amber-950 dark:text-amber-300',
    chip: 'bg-amber-500/15',
    bar: 'bg-[var(--color-warning)]',
    barOver: 'bg-rose-500',
    line: 'border-amber-500/20',
  },
];

export const MacroBreakdownCard = ({ summary = {}, macroTargets = null, onOpenCalculator, onOpenDocs }) => {
  const { t, num, percent, qty } = useLanguage();
  const progress = computeMacroProgress({
    caloriesConsumed: summary.caloriesConsumed || 0,
    calorieBudget: summary.dailyCalorieGoal || 2000,
    proteinTaken: summary.totalProtein || 0,
    carbsTaken: summary.totalCarbs || 0,
    fatTaken: summary.totalFat || 0,
    macroTargets,
  });
  const { calories } = progress;

  return (
    <Card
      hover
      title={t('macroCard.title')}
      subtitle={t('macroCard.subtitle')}
      icon={PieChartIcon}
      action={
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="ghost" size="xs" icon={BookOpen} onClick={onOpenDocs} className="text-secondary hover:text-primary cursor-pointer text-[13px]">
            {t('macroCard.scienceDocs')}
          </Button>
          <Button variant="outline" size="xs" icon={Calculator} onClick={onOpenCalculator} className="font-bold text-[13px] cursor-pointer">
            {t('macroCard.recalculate')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {MACROS.map((m) => {
            const p = progress[m.id];
            return (
              <div key={m.id} className={`p-4 rounded-[22px] hover:shadow-md transition-all duration-300 flex flex-col justify-between space-y-3 ${m.box}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${m.dot}`} />
                    <span className={`text-xs font-bold truncate ${m.text}`}>{t(`calories.${m.id}`)}</span>
                    <span className="text-xs text-secondary font-medium shrink-0">({t('macroCard.perGram').replace('{n}', num(m.kcal))})</span>
                  </div>
                  <Badge variant={m.badge} size="xs">
                    {t('macroCard.share').replace('{n}', percent(progress.percentages[m.id]))}
                  </Badge>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl sm:text-3xl font-extrabold text-primary tracking-tight">{num(p.taken)}</span>
                      <span className="text-xs sm:text-sm font-semibold text-secondary">/ {qty(p.target, 'g')}</span>
                    </div>
                    <span className={`text-xs font-extrabold px-2 py-0.5 rounded-xl ${m.text} ${m.chip}`}>{percent(p.totalPercent)}</span>
                  </div>
                  <div className="w-full h-2.5 bg-subtle rounded-full overflow-hidden mt-2 p-0.5">
                    <div className={`h-full rounded-full transition-all duration-500 ${p.over > 0 ? m.barOver : m.bar}`} style={{ width: `${p.percent}%` }} />
                  </div>
                </div>

                <div className={`pt-2.5 border-t flex items-center justify-between text-[13px] sm:text-xs ${m.line}`}>
                  <span className="text-secondary font-medium">{t('macroCard.left')}</span>
                  {p.remaining > 0 ? (
                    <span className={`font-extrabold ${m.text}`}>{qty(p.remaining, 'g')}</span>
                  ) : (
                    <span className="font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {p.over > 0 ? t('macroCard.over').replace('{n}', qty(p.over, 'g')) : t('macroCard.reached')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3.5 bg-subtle/90 dark:bg-subtle/50 rounded-[22px] flex items-center gap-3 text-xs">
          <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-primary">
              {t('today.eaten')}: <span className="text-indigo-600 dark:text-indigo-400 font-extrabold">{num(calories.taken)}</span>{' '}
              <span className="text-secondary font-normal">/ {qty(calories.target, 'kcal')}</span>
            </div>
            <span className="text-[13px] text-secondary">
              {calories.remaining > 0
                ? `${t('macroCard.left')}: ${qty(calories.remaining, 'kcal')}`
                : t('macroCard.over').replace('{n}', qty(calories.over, 'kcal'))}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default MacroBreakdownCard;
