import api from './api';
import { searchWords } from '../i18n/names';

/** Foods that match what was typed, in any of the app's languages. Guests search the built-in foods only. */
export const searchFoods = async (text, user) => {
  const q = encodeURIComponent(text.trim());
  if (user) return (await api.get(`/food-items/search?q=${q}`)).data || [];
  const { foods = [] } = (await api.get(`/foods?limit=12&q=${q}`)).data || {};
  return foods.map((food) => ({ ...food, unitType: food.unit, table: food.source }));
};

/** Exercises that match what was typed, in any of the app's languages. */
export const searchExercises = async (text, language) => {
  const answers = await Promise.allSettled(
    searchWords(language, text).map((q) => api.get(`/workout-types/search?q=${encodeURIComponent(q)}`))
  );
  const failed = answers.find((a) => a.status === 'rejected');
  if (failed && answers.every((a) => a.status === 'rejected')) throw failed.reason;
  // The first answer is for the words as typed; the translated ones fit better.
  const found = [...answers.slice(1), answers[0]].flatMap((a) => a.value?.data || []);
  return [...new Map(found.map((item) => [item.name, item])).values()].slice(0, 12);
};
