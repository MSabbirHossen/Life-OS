// Date helpers that follow the reader's language.

// Hijri month names, Muharram first. Android's WebView has no Islamic calendar
// names for English or Bangla and prints the Gregorian ones ("July" for Rajab).
const HIJRI_MONTHS = {
  en: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
  bn: ['মুহররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি', 'রজব', 'শা‘বান', 'রমজান', 'শাওয়াল', 'জ্বিলকদ', 'জ্বিলহজ্জ'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
};

const numericHijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });

// { day, month (1 is Muharram), year } in the Umm al-Qura calendar, or null
// where the browser lacks it.
export const hijriParts = (dateStr) => {
  if (!numericHijri.resolvedOptions().calendar.startsWith('islamic')) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const parts = numericHijri.formatToParts(new Date(y, m - 1, d));
  const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
  const result = { day: get('day'), month: get('month'), year: get('year') };
  return Object.values(result).every(Number.isInteger) ? result : null;
};

const monthName = (month, lang) => (HIJRI_MONTHS[lang] || HIJRI_MONTHS.en)[month - 1];

// The Hijri day for a calendar cell: { label: "14", monthName: "Rajab", isFirst }.
export const hijriDay = (dateStr, lang) => {
  const h = hijriParts(dateStr);
  if (!h) return null;
  return { label: h.day.toLocaleString(lang), monthName: monthName(h.month, lang), isFirst: h.day === 1 };
};

// The Hijri months from one date to another, e.g. "Jumada II – Rajab 1448".
export const formatHijriMonths = (from, to, lang) => {
  const a = hijriParts(from);
  const b = hijriParts(to);
  if (!a || !b) return '';
  const year = (y) => y.toLocaleString(lang, { useGrouping: false });
  const end = `${monthName(b.month, lang)} ${year(b.year)}`;
  if (a.month === b.month && a.year === b.year) return end;
  return `${monthName(a.month, lang)}${a.year === b.year ? '' : ` ${year(a.year)}`} – ${end}`;
};

// Hijri date (Umm al-Qura) without the era, or '' where the browser lacks the
// Islamic calendar.
export const formatHijri = (dateStr, lang) => {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    // The month number is right everywhere; only the names are unreliable.
    const monthNumber = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric' })
      .formatToParts(date)
      .find((p) => p.type === 'month').value;
    const monthName = HIJRI_MONTHS[lang]?.[Number(monthNumber) - 1];
    return new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
      .formatToParts(date)
      .filter((p) => p.type !== 'era')
      .map((p) => (p.type === 'month' && monthName ? monthName : p.value))
      .join('')
      .replace(/[\s,،]+$/, '')
      .trim();
  } catch {
    return '';
  }
};

export const formatLongDate = (dateStr, lang, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang, opts);
};

// A number in the reader's digits (Bangla, Arabic-Indic, Latin).
export const formatNumber = (n, lang) => Number(n || 0).toLocaleString(lang);

// Minutes as "2h 05m", with digits in the reader's language.
export const formatDuration = (mins, lang) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rest = (m % 60).toLocaleString(lang, { minimumIntegerDigits: 2 });
  return `${h.toLocaleString(lang)}h ${rest}m`;
};

// Money in the reader's language, e.g. "৳1,250" or "$1,250.50".
export const formatMoney = (amount, currency, lang, digits = 2) => {
  // Whole amounts stay short; the rest get all their digits: $4, $4.50.
  const whole = Number.isInteger(Number((Number(amount) || 0).toFixed(digits)));
  try {
    return new Intl.NumberFormat(lang, {
      style: 'currency',
      currency,
      // "$" and "৳" instead of "US$" and "BDT"; the rest keep their longer
      // form, since many currencies share a sign.
      currencyDisplay: ['USD', 'BDT'].includes(currency) ? 'narrowSymbol' : 'symbol',
      minimumFractionDigits: whole ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(Number(amount) || 0);
  } catch {
    return `${(Number(amount) || 0).toFixed(digits)} ${currency}`;
  }
};
