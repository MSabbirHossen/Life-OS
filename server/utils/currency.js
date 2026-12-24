// Standard rates relative to 1 USD
const RATES_TO_USD = {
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

export const convertCurrency = (amt, fromCurr = 'USD', toCurr = 'USD') => {
  if (!amt) return 0;
  const from = (fromCurr || 'USD').toUpperCase();
  const to = (toCurr || 'USD').toUpperCase();
  if (from === to) return amt;

  const fromRate = RATES_TO_USD[from];
  const toRate = RATES_TO_USD[to];

  if (fromRate && toRate) {
    const amtInUsd = amt / fromRate;
    return amtInUsd * toRate;
  }
  return amt; // 1:1 fallback for unknown/custom codes
};
