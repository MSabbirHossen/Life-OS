import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { formatDuration } from '../../utils/hijri';
import { between, fill } from '../../utils/plannerView';

/** How an exercise of the plan is written: "3 × 8–12 · 40 kg". */
export const useLineText = () => {
  const { t, num, language } = useLanguage();
  const units = useWeightUnit();
  const seconds = (n) => fill(t('units.seconds'), { n: num(n) });

  const amount = (line) => {
    if (line.kind !== 'strength') return formatDuration(line.minutes, language);
    const sets = line.timed
      ? fill(t('planner.day.setsTime'), { s: num(line.sets), time: seconds(line.reps) })
      : fill(t('planner.day.sets'), { s: num(line.sets), a: num(line.repsMin), b: num(line.repsMax) });
    return line.weightKg ? `${sets}${between(language)}${units.weight(line.weightKg)}${line.guess ? ` (${t('planner.day.guessMark')})` : ''}` : sets;
  };
  const hints = (line) =>
    line.kind !== 'strength'
      ? []
      : [!line.timed && fill(t('planner.day.aim'), { n: num(line.reps) }), fill(t('planner.day.rest'), { time: seconds(line.rest) })].filter(Boolean);
  const did = ({ kind, timed, result }) => {
    if (!result?.done) return t('planner.day.missed');
    if (kind !== 'strength') return formatDuration(result.minutes, language);
    const reps = result.reps.map((n) => (timed ? seconds(n) : num(n))).join(between(language));
    return result.weightKg ? `${units.weight(result.weightKg)}: ${reps}` : reps;
  };
  return { amount, hints, did, seconds };
};
