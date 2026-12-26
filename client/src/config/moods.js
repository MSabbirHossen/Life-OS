// The moods an entry in the journal can have. Saved by `value`; the label comes
// from `journal.moods` in the dictionaries.
export const MOODS = [
  { value: 'Happy', emoji: '😊' },
  { value: 'Productive', emoji: '💪' },
  { value: 'Calm', emoji: '😌' },
  { value: 'Tired', emoji: '😴' },
  { value: 'Frustrated', emoji: '😤' },
  { value: 'Reflective', emoji: '🤔' },
];

// The answers for <Choices>, in the current language.
export const moodOptions = (t) => MOODS.map((m) => ({ ...m, label: t(`journal.moods.${m.value}`, m.value) }));

// Adds or removes one value of a list.
export const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
