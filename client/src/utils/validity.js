import { getTranslation } from '../i18n';

// "Please fill out this field" comes from the browser, in the browser's own
// language. This says it in the language of the app.
const KEYS = [
  ['valueMissing', 'form.fillIn'],
  ['typeMismatch', 'form.checkThis'],
  ['patternMismatch', 'form.checkThis'],
  ['badInput', 'form.checkThis'],
  ['stepMismatch', 'form.checkThis'],
];

export const translateFormMessages = () => {
  const marked = new Set();
  // A field with our message counts as wrong until the message is taken away.
  const clear = () => {
    marked.forEach((el) => el.setCustomValidity(''));
    marked.clear();
  };
  const onInvalid = ({ target: el }) => {
    const { validity: v } = el;
    if (v.customError) return;
    const lang = document.documentElement.lang || 'en';
    const say = (key, n) => getTranslation(lang, key).replace('{n}', n);
    const key = KEYS.find(([flag]) => v[flag])?.[1];
    if (key) el.setCustomValidity(say(el.type === 'email' && !v.valueMissing ? 'form.checkEmail' : key));
    else if (v.rangeUnderflow) el.setCustomValidity(say('form.atLeast', el.min));
    else if (v.rangeOverflow) el.setCustomValidity(say('form.atMost', el.max));
    else return;
    marked.add(el);
  };
  const events = ['input', 'change', 'click', 'keydown'];
  document.addEventListener('invalid', onInvalid, true);
  events.forEach((name) => document.addEventListener(name, clear, true));
  return () => {
    clear();
    document.removeEventListener('invalid', onInvalid, true);
    events.forEach((name) => document.removeEventListener(name, clear, true));
  };
};
