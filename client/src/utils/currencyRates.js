import api from './api';

// How much of each currency 1 USD is. The fixed numbers are for guests and for
// when the server's rates of the day can't be loaded.
const FIXED = {
  rates: {
    USD: 1, SAR: 3.75, BDT: 120, EUR: 0.92, GBP: 0.79, AED: 3.67, INR: 83.5, CAD: 1.37,
    AUD: 1.52, QAR: 3.64, MYR: 4.7, TRY: 33, JPY: 155, KWD: 0.31, OMR: 0.38, PKR: 278,
  },
  date: null,
};
const KEY = 'lifeos_rates';
// The source asks for a link wherever its rates are shown.
export const RATES_SOURCE = { name: 'ExchangeRate-API', url: 'https://www.exchangerate-api.com' };

const saved = () => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    return kept?.rates?.USD === 1 ? kept : FIXED;
  } catch {
    return FIXED;
  }
};
let current = saved();

/** The day the rates are from (YYYY-MM-DD), or null for the fixed ones. */
export const ratesDate = () => current.date;

/** Loads the server's rates, the ones its totals use. Keeps the last ones when it fails. */
export const loadRates = async () => {
  try {
    const { data } = await api.getCached('/finance/rates', { ttl: 60 * 60 * 1000 });
    if (data?.rates?.USD !== 1) return;
    current = data;
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('Could not load the currency rates', err.message);
  }
};

export const getConversionRate = (from, to) => {
  const f = current.rates[(from || 'USD').toUpperCase()];
  const t = current.rates[(to || 'USD').toUpperCase()];
  return f && t ? t / f : 1;
};

export const convertAmount = (amt, from, to) => {
  if (!amt || isNaN(Number(amt))) return '';
  const result = Number(amt) * getConversionRate(from, to);
  return result >= 100 ? result.toFixed(2) : result.toFixed(4);
};
