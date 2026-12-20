// Date helpers that follow the reader's language.

// Hijri date (Umm al-Qura) without the era, or '' where the browser lacks the
// Islamic calendar.
export const formatHijri = (dateStr, lang) => {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
      .formatToParts(new Date(y, m - 1, d))
      .filter((p) => p.type !== 'era')
      .map((p) => p.value)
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
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    }).format(Number(amount) || 0);
  } catch {
    return `${(Number(amount) || 0).toFixed(digits)} ${currency}`;
  }
};
