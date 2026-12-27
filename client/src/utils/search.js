import api from './api';
import { searchWords } from '../i18n/names';

/** Foods or exercises that match what was typed, in any of the app's languages. */
export const searchLibrary = async (path, text, language, kind) => {
  const answers = await Promise.allSettled(
    searchWords(language, text, kind).map((q) => api.get(`${path}?q=${encodeURIComponent(q)}`))
  );
  const failed = answers.find((a) => a.status === 'rejected');
  if (failed && answers.every((a) => a.status === 'rejected')) throw failed.reason;
  // The first answer is for the words as typed; the translated ones fit better.
  const found = [...answers.slice(1), answers[0]].flatMap((a) => a.value?.data || []);
  return [...new Map(found.map((item) => [item.name, item])).values()].slice(0, 12);
};
