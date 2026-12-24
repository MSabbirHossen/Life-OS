// Date helpers that follow the reader's language.

// Hijri month names, Muharram first. Android's WebView has no Islamic calendar
// names for English or Bangla and prints the Gregorian ones ("July" for Rajab).
const HIJRI_MONTHS = {
  en: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
  bn: ['মুহররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি', 'রজব', 'শা‘বান', 'রমজান', 'শাওয়াল', 'জ্বিলকদ', 'জ্বিলহজ্জ'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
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
  try {
    return new Intl.NumberFormat(lang, {
      style: 'currency',
      currency,
      // "$" and "৳" instead of "US$" and "BDT"; the rest keep their longer
      // form, since many currencies share a sign.
      currencyDisplay: ['USD', 'BDT'].includes(currency) ? 'narrowSymbol' : 'symbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    }).format(Number(amount) || 0);
  } catch {
    return `${(Number(amount) || 0).toFixed(digits)} ${currency}`;
  }
};
