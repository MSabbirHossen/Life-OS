// Everything written with digits goes through here, so that a Bangla page has
// Bangla digits and an Arabic page Arabic ones, whatever the phone prefers.

const DIGITS = { bn: 'beng', ar: 'arab' };
const ZERO = { bn: 0x09e6, ar: 0x0660 };

/** The locale to give to Intl and `toLocale…String` for a language of the app. */
export const localeOf = (language = 'en', calendar = '') => {
  const lang = String(language || 'en').split('-')[0];
  const parts = [calendar && `ca-${calendar}`, DIGITS[lang] && `nu-${DIGITS[lang]}`].filter(Boolean);
  return parts.length ? `${lang}-u-${parts.join('-')}` : lang;
};

/** Swaps the 0–9 in a text for the reader's own digits: "16:8" → "১৬:৮". */
export const toDigits = (text, language) => {
  const zero = ZERO[String(language || 'en').split('-')[0]];
  return zero ? String(text).replace(/\d/g, (d) => String.fromCharCode(zero + Number(d))) : String(text);
};

/** The reader's digits back to 0–9, for text they typed. */
export const fromDigits = (text) =>
  String(text).replace(/[০-৯]/g, (d) => d.charCodeAt(0) - ZERO.bn).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - ZERO.ar);

const formatters = new Map();
export const dateFormatter = (language, options, calendar) => {
  const key = `${language}|${calendar || ''}|${JSON.stringify(options)}`;
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat(localeOf(language, calendar), options));
  return formatters.get(key);
};

export const formatNumber = (n, language, options) => (Number(n) || 0).toLocaleString(localeOf(language), options);

/** 45 → "45%", "৪৫%", "٤٥٪". */
export const formatPercent = (n, language) =>
  formatNumber((Number(n) || 0) / 100, language, { style: 'percent', maximumFractionDigits: 0 });

// Bangla has no AM and PM: people name the part of the day.
const partOfDay = (hour) => {
  if (hour < 4 || hour >= 20) return 'রাত';
  if (hour < 6) return 'ভোর';
  if (hour < 12) return 'সকাল';
  if (hour < 15) return 'দুপুর';
  if (hour < 18) return 'বিকাল';
  return 'সন্ধ্যা';
};

const hourAndMinute = (date, timeZone) => {
  const parts = dateFormatter('en', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return [get('hour'), get('minute')];
};

const banglaTime = (date, timeZone) => {
  const [hour, minute] = hourAndMinute(date, timeZone);
  return { part: partOfDay(hour), clock: toDigits(`${hour % 12 || 12}:${String(minute).padStart(2, '0')}`, 'bn') };
};

/** A time of day: "2:10 PM", "দুপুর ২:১০", "٢:١٠ م". */
export const formatTime = (date, language, timeZone) => {
  if (language === 'bn') {
    const { part, clock } = banglaTime(date, timeZone);
    return `${part} ${clock}`;
  }
  return dateFormatter(language, { hour: 'numeric', minute: '2-digit', timeZone }).format(date);
};

export const formatTimeSpan = (from, to, language, timeZone) => {
  if (language === 'bn') {
    const [a, b] = [banglaTime(from, timeZone), banglaTime(to, timeZone)];
    return `${a.part} ${a.clock} – ${a.part === b.part ? '' : `${b.part} `}${b.clock}`;
  }
  return dateFormatter(language, { hour: 'numeric', minute: '2-digit', timeZone }).formatRange(from, to);
};

/** A full hour, for the side of a day view: "2 PM", "দুপুর ২টা", "٢ م". */
export const formatHourOf = (hour, language) =>
  language === 'bn'
    ? `${partOfDay(hour)} ${toDigits(hour % 12 || 12, 'bn')}টা`
    : dateFormatter(language, { hour: 'numeric' }).format(new Date(2026, 0, 1, hour));

const SIGNS = { USD: '$', BDT: '৳', EUR: '€', GBP: '£', INR: '₹', TRY: '₺', JPY: '¥' };

/** A currency by name: "US Dollar", "মার্কিন ডলার", "دولار أمريكي". */
export const currencyName = (code, language) => {
  try {
    return new Intl.DisplayNames(localeOf(language), { type: 'currency' }).of(code);
  } catch {
    return code;
  }
};

/** Short, to stand next to an amount: "SAR" in English, "$" or "সৌদি রিয়াল" otherwise. */
export const currencyUnit = (code, language) =>
  language === 'en' ? code : SIGNS[code] || currencyName(code, language);

/** For a list to choose from: "US Dollar (USD)", "মার্কিন ডলার ($)". */
export const currencyLabel = (code, language) => {
  const name = currencyName(code, language);
  const mark = language === 'en' ? code : SIGNS[code];
  return mark && mark !== name ? `${name} (${mark})` : name;
};

/** Between two parts of a sentence: ", " or "، ". */
export const comma = (language) => (language === 'ar' ? '، ' : ', ');
