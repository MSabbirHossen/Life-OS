import api from './api';

/** Foods that match what was typed, in any of the app's languages. Guests search the built-in foods only. */
export const searchFoods = async (text, user) => {
  const q = encodeURIComponent(text.trim());
  if (user) return (await api.get(`/food-items/search?q=${q}`)).data || [];
  const { foods = [] } = (await api.get(`/foods?limit=12&q=${q}`)).data || {};
  return foods.map((food) => ({ ...food, unitType: food.unit, table: food.source }));
};

/** Exercises that match what was typed, in any of the app's languages. Guests search the built-in ones only. */
export const searchExercises = async (text, user) => {
  const q = encodeURIComponent(text.trim());
  if (user) return (await api.get(`/workout-types/search?q=${q}`)).data || [];
  return (await api.get(`/exercises?limit=15&q=${q}`)).data?.exercises || [];
};

/** The built-in exercise with exactly this (English) name, or undefined. */
export const exerciseNamed = async (name) => {
  const { exercises = [] } = (await api.get(`/exercises?limit=5&q=${encodeURIComponent(name)}`)).data || {};
  return exercises.find((e) => e.name === name);
};
