// How much of each currency 1 USD is, for when today's rates can't be loaded.
const FIXED_RATES = {
  USD: 1.0,
  SAR: 3.75,
  BDT: 120.0,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  INR: 83.5,
  CAD: 1.37,
  AUD: 1.52,
  QAR: 3.64,
  MYR: 4.70,
  TRY: 33.0,
  JPY: 155.0,
  KWD: 0.31,
  OMR: 0.38,
  PKR: 278.0,
};

// Free daily rates without a key; the app shows a link to the source, as it asks.
const SOURCE = 'https://open.er-api.com/v6/latest/USD';
const FRESH_MS = 12 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const WAIT_MS = 2000;

let current = { rates: FIXED_RATES, date: null }; // date: YYYY-MM-DD, null for the fixed ones
let nextLoad = Infinity; // Only the running server loads rates; tests use the fixed ones.
let loading = null;

export const useLiveRates = () => {
  nextLoad = 0;
};

const load = async () => {
  try {
    const answer = await fetch(SOURCE, { signal: AbortSignal.timeout(WAIT_MS) });
    const body = await answer.json();
    if (body.result !== 'success' || body.rates?.USD !== 1) throw new Error('unexpected answer');
    const usable = Object.entries(body.rates).filter(([, rate]) => Number.isFinite(rate) && rate > 0);
    current = {
      rates: { ...FIXED_RATES, ...Object.fromEntries(usable) },
      date: new Date(body.time_last_update_unix * 1000).toISOString().slice(0, 10),
    };
    nextLoad = Date.now() + FRESH_MS;
  } catch (err) {
    console.warn('[Currency]: could not load the rates -', err.message);
    nextLoad = Date.now() + RETRY_MS;
  }
};

// The rates in use, { rates, date }, loaded first when they are old. Await it
// before converting. It never fails: the last known rates stay.
export const currentRates = async () => {
  if (Date.now() >= nextLoad) {
    loading ??= load().finally(() => {
      loading = null;
    });
    await loading;
  }
  return current;
};

export const convertCurrency = (amt, fromCurr = 'USD', toCurr = 'USD') => {
  if (!amt) return 0;
  const from = (fromCurr || 'USD').toUpperCase();
  const to = (toCurr || 'USD').toUpperCase();
  if (from === to) return amt;

  const fromRate = current.rates[from];
  const toRate = current.rates[to];

  if (fromRate && toRate) {
    const amtInUsd = amt / fromRate;
    return amtInUsd * toRate;
  }
  return amt; // 1:1 fallback for unknown/custom codes
};
