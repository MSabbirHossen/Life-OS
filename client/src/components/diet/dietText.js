import { useLanguage } from '../../context/LanguageContext';
import { fill } from '../../utils/plannerView';

/** Amounts of food in words: "175 g", "2 pieces". */
export const useAmount = () => {
  const { t, num, qty } = useLanguage();
  return (amount, unit) => {
    if (unit === 'gram') return qty(amount, 'g');
    if (unit === 'ml') return qty(amount, 'ml');
    const word = unit === 'tablespoon' ? 'spoon' : unit === 'bowl' ? 'bowl' : 'piece';
    return fill(t(`diet.amount.${word}${amount === 1 ? 'One' : 'Many'}`), { n: num(amount) });
  };
};

/** Everything to buy for some days, in the order of the kitchen: [{ group, foods: [{ id, name, unit, amount }] }]. */
export const shoppingList = (days) => {
  const groups = { grain: [], protein: [], produce: [], other: [] };
  const place = {
    grain: 'grain', morningGrain: 'grain', main: 'protein', morningProtein: 'protein', protein: 'protein', pulse: 'protein', dairy: 'protein',
    veg: 'produce', salad: 'produce', fruit: 'produce', dates: 'produce',
  };
  const all = new Map();
  for (const line of days.flatMap((d) => d.meals.flatMap((m) => m.lines))) {
    const known = all.get(line.id);
    if (known) known.amount = Math.round((known.amount + line.amount) * 10) / 10;
    else {
      const item = { id: line.id, name: line.name, unit: line.unit, amount: line.amount };
      all.set(line.id, item);
      groups[place[line.role] ?? 'other'].push(item);
    }
  }
  return Object.entries(groups).filter(([, foods]) => foods.length).map(([group, foods]) => ({ group, foods }));
};
