import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHijri } from '../src/utils/hijri.js';

// One Gregorian date inside each Hijri month, Muharram 1448 to Dhul-Hijjah 1448.
const DATES = ['2026-06-25', '2026-07-25', '2026-08-25', '2026-09-22', '2026-10-22', '2026-11-20',
  '2026-12-23', '2027-01-20', '2027-02-18', '2027-03-20', '2027-04-18', '2027-05-18'];

// Formats like Android's WebView, which prints Gregorian month names for the Islamic calendar.
const withWebViewNames = (fn) => {
  const Original = Intl.DateTimeFormat;
  Intl.DateTimeFormat = class extends Original {
    constructor(locale, opts) {
      super(locale, opts);
      this.longMonth = opts?.month === 'long';
    }

    formatToParts(date) {
      return super.formatToParts(date).map((p) => (p.type === 'month' && this.longMonth ? { ...p, value: 'July' } : p));
    }
  };
  try {
    return fn();
  } finally {
    Intl.DateTimeFormat = Original;
  }
};

test('formats the Hijri date in each language', () => {
  assert.equal(formatHijri('2026-12-23', 'en'), 'Rajab 14, 1448');
  assert.match(formatHijri('2026-12-23', 'bn'), /রজব/);
  assert.match(formatHijri('2026-12-23', 'ar'), /رجب/);
});

test('Gregorian month names from the WebView never reach the reader', () => {
  for (const lang of ['en', 'bn', 'ar']) {
    const expected = DATES.map((d) => formatHijri(d, lang));
    const actual = withWebViewNames(() => DATES.map((d) => formatHijri(d, lang)));
    assert.deepEqual(actual, expected);
    assert.equal(new Set(actual.map((s) => s.replace(/[\d০-৯٠-٩]/g, ''))).size, 12, lang);
  }
});

test('month names match the full Islamic calendar data', () => {
  for (const lang of ['en', 'bn', 'ar']) {
    const long = new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric' });
    for (const d of DATES) {
      const [y, m, day] = d.split('-').map(Number);
      const name = long.formatToParts(new Date(y, m - 1, day)).find((p) => p.type === 'month').value;
      assert.ok(formatHijri(d, lang).includes(name), `${lang} ${d}: ${name}`);
    }
  }
});
