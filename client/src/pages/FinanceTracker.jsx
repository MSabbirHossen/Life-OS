import React, { useState, useEffect, useCallback } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatMoney } from '../utils/hijri';
import { Card } from '../components/Card';
import { LogDays, LogRow } from '../components/Log';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More, NumberField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { ShowMore } from '../components/ShowMore';
import { LoadingScreen } from '../components/LoadingScreen';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { currencyLabel, currencyName, currencyUnit } from '../utils/locale';
import { DateInput } from '../components/DateInput';
import { getFormattedDate } from '../utils/dateHelpers';
import {
  Wallet,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  CreditCard,
  Layers,
  Coins,
  Banknote,
  Landmark,
  Smartphone,
  Eye,
  EyeOff,
} from 'lucide-react';

const NESTED_EXPENSE_CATEGORIES = {
  'Food & Dining': ['Breakfast', 'Lunch', 'Dinner', 'Sahri', 'Iftar', 'Groceries', 'Restaurants', 'Coffee & Snacks', 'Delivery'],
  'Religion & Deen': ['Umrah & Hajj', 'Fitra', 'Zakat', 'Sadaqah', 'Islamic Books', 'Donations'],
  'Giving Loan & Qard Hasan': ['Qard Hasan (Karze Hasana)', 'Giving Personal Loan', 'Giving Family/Friends Loan', 'Business Loan Disbursed', 'Emergency Lending'],
  'Technology & Cloud': ['Cloud & Hosting', 'AI Tools', 'Software Subscriptions', 'Hardware & Gadgets', 'Domains'],
  'Housing & Rent': ['Rent', 'Maintenance', 'Furniture', 'Home Improvement'],
  'Bills & Utilities': ['Electricity', 'Water', 'Internet', 'Mobile Recharge', 'Gas'],
  'Transportation': ['Fuel', 'Public Transit', 'Taxi/Rideshare (Uber)', 'Vehicle Maintenance'],
  'Shopping & Apparel': ['Clothing', 'Electronics', 'Personal Care', 'Accessories'],
  'Health & Fitness': ['Gym & Training', 'Medical', 'Pharmacy', 'Supplements'],
  'Education & Courses': ['Books', 'Courses & Certifications', 'Tuition', 'Software Tools'],
  'Gifts & Family': ['Family Support', 'Gifts', 'Celebrations'],
  'Other Expense': ['Miscellaneous', 'Uncategorized'],
};

const NESTED_INCOME_CATEGORIES = {
  'Salary & Wages': ['Monthly Salary', 'Bonus & Incentives', 'Overtime', 'Allowances'],
  'Freelance & Business': ['Client Projects', 'Consulting', 'Digital Sales', 'Contract Work'],
  'Loan Payback & Return': ['Loan Repayment Received (Payback)', 'Qard Hasan (Karze Hasana) Returned', 'Personal Loan Payback', 'Refunds & Reimbursements'],
  'Investments & Dividends': ['Stock Dividends', 'Profit Share', 'Real Estate / Rent', 'Savings Profit'],
  'Gift & Support': ['Family Support', 'Gifts', 'Financial Aid'],
  'Other Income': ['Miscellaneous', 'Uncategorized'],
};

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Debit Card', 'Credit Card', 'Mobile Wallet (bKash/Nagad)', 'Other'];

const METHOD_ICONS = {
  Cash: Banknote,
  'Bank Transfer': Landmark,
  'Debit Card': CreditCard,
  'Credit Card': CreditCard,
  'Mobile Wallet (bKash/Nagad)': Smartphone,
  Other: Wallet,
};

export const POPULAR_CURRENCIES = [
  'USD',
  'BDT',
  'SAR',
  'EUR',
  'GBP',
  'AED',
  'INR',
  'CAD',
  'AUD',
  'QAR',
  'MYR',
  'TRY',
  'JPY',
  'KWD',
  'OMR',
  'PKR',
];

export const CURRENCY_SYMBOLS = {
  USD: '$',
  BDT: '৳',
  SAR: '﷼',
  EUR: '€',
  GBP: '£',
  AED: 'د.إ',
  INR: '₹',
  CAD: 'C$',
  AUD: 'A$',
  QAR: 'ر.ق',
  MYR: 'RM',
  TRY: '₺',
  JPY: '¥',
  KWD: 'د.ك',
  OMR: 'ر.ع',
  PKR: '₨',
};

// Rates relative to 1 USD
export const RATES_TO_USD = {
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

export const getConversionRate = (from, to) => {
  const f = (from || 'USD').toUpperCase();
  const t = (to || 'USD').toUpperCase();
  if (f === t) return 1;
  const fRate = RATES_TO_USD[f];
  const tRate = RATES_TO_USD[t];
  if (fRate && tRate) {
    return tRate / fRate;
  }
  return 1;
};

export const convertAmount = (amt, from, to) => {
  if (!amt || isNaN(Number(amt))) return '';
  const rate = getConversionRate(from, to);
  const result = Number(amt) * rate;
  return result >= 100 ? result.toFixed(2) : result.toFixed(4);
};

// A currency from the list, or any other code typed by hand.
const CurrencySelectorInput = ({ value, onChange, label, availableCurrencies, className = '' }) => {
  const { t, language } = useLanguage();
  const [custom, setCustom] = useState(null);

  if (custom !== null) {
    return (
      <Field label={label} className={className} action={<LabelAction onClick={() => setCustom(null)}>{t('form.currencyList')}</LabelAction>}>
        <input
          type="text"
          maxLength={6}
          value={custom}
          onChange={(e) => {
            const code = e.target.value.toUpperCase();
            setCustom(code);
            if (code.trim()) onChange(code.trim());
          }}
          placeholder={t('form.currencyCode')}
          className="input-base font-semibold uppercase placeholder:normal-case"
          autoFocus
        />
      </Field>
    );
  }

  return (
    <Field label={label} className={className}>
      <select value={value} onChange={(e) => (e.target.value === '__custom__' ? setCustom('') : onChange(e.target.value))} className="select-base font-semibold">
        {(availableCurrencies.includes(value) ? availableCurrencies : [value, ...availableCurrencies]).map((c) => (
          <option key={c} value={c}>
            {currencyLabel(c, language)}
          </option>
        ))}
        <option value="__custom__">{t('form.otherCurrency')}</option>
      </select>
    </Field>
  );
};

export const FinanceTracker = ({ selectedDate }) => {
  const { user } = useAuth();
  const { t, language, num, name, percent, isRTL } = useLanguage();
  const amountDir = isRTL ? 'rtl' : 'ltr';
  const currencyIs = (code) => currencyName(code, language);
  const defaultCurrency = (user?.currency || localStorage.getItem('lifeos_currency') || 'USD').toUpperCase();
  const [customCurrencies, setCustomCurrencies] = useState([]);
  const [visibleCount, setVisibleCount] = useState(15);
  const availableCurrencies = Array.from(new Set([defaultCurrency, ...POPULAR_CURRENCIES, ...customCurrencies]));
  const displayCurrency = defaultCurrency || 'USD';

  const [transactions, setTransactions] = useState(() => getLocalCache('/finance/transactions')?.data?.transactions || getLocalCache('/finance/transactions')?.data || []);
  const [summary, setSummary] = useState(() => getLocalCache(`/finance/summary?currency=${defaultCurrency}`)?.data || {
    currency: defaultCurrency,
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    methodBalances: {},
    currencyTotals: {},
  });
  const [loading, setLoading] = useState(() => !getLocalCache('/finance/transactions'));

  // Blur / Privacy Mode State
  const [isPageBlurred, setIsPageBlurred] = useState(() => {
    return localStorage.getItem('lifeos_blur_finance') === 'true';
  });
  const [blurredCards, setBlurredCards] = useState({});

  const togglePageBlur = () => {
    const newState = !isPageBlurred;
    setIsPageBlurred(newState);
    localStorage.setItem('lifeos_blur_finance', String(newState));
    setBlurredCards({});
  };

  const isCardBlurred = (cardId) => {
    if (blurredCards[cardId] !== undefined) {
      return blurredCards[cardId];
    }
    return isPageBlurred;
  };

  const toggleCardBlur = (cardId) => {
    setBlurredCards((prev) => ({
      ...prev,
      [cardId]: !(prev[cardId] !== undefined ? prev[cardId] : isPageBlurred),
    }));
  };

  // Filters State
  const [filterType, setFilterType] = useState('all');
  const [filterCurrency, setFilterCurrency] = useState('all');

  // Modals State
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingTransactionId, setEditingTransactionId] = useState(null);

  // Transaction Form State (Log Income / Expense)
  const [formDate, setFormDate] = useState(selectedDate || getFormattedDate());
  const [formType, setFormType] = useState('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [category, setCategory] = useState('Food & Dining');
  const [subCategory, setSubCategory] = useState('Breakfast');
  const [paymentMethod, setPaymentMethod] = useState('Debit Card');
  const [notes, setNotes] = useState('');

  // Fund Transfer & Currency Exchange Form State
  const [transferDate, setTransferDate] = useState(selectedDate || getFormattedDate());
  const [transferTitle, setTransferTitle] = useState('');
  const [fromMethod, setFromMethod] = useState('Bank Transfer');
  const [toMethod, setToMethod] = useState('Cash');
  const [fromCurrency, setFromCurrency] = useState(defaultCurrency);
  const [toCurrency, setToCurrency] = useState(defaultCurrency);
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [isCustomRate, setIsCustomRate] = useState(false);
  const [transferNotes, setTransferNotes] = useState('');

  const [loadError, setLoadError] = useState(false);

  const fetchFinanceData = useCallback(async (showLoading = true) => {
    const hasCache = getLocalCache('/finance/transactions');
    if (showLoading && !hasCache) setLoading(true);

    try {
      const [txRes, summaryRes] = await Promise.all([
        api.get('/finance/transactions'),
        api.get(`/finance/summary?currency=${defaultCurrency}`),
      ]);
      const txData = txRes.data.transactions || txRes.data || [];
      const sumData = summaryRes.data || {
        currency: defaultCurrency,
        totalIncome: 0,
        totalExpenses: 0,
        netSavings: 0,
        methodBalances: {},
        currencyTotals: {},
      };
      setLocalCache('/finance/transactions', txData);
      setLocalCache(`/finance/summary?currency=${defaultCurrency}`, sumData);

      setTransactions(txData);
      setSummary(sumData);
      setLoadError(false);
    } catch (err) {
      console.error('Failed to fetch finance data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  }, [defaultCurrency]);

  useEffect(() => {
    fetchFinanceData(true);
  }, [fetchFinanceData, selectedDate]);
  useSyncRefresh(() => fetchFinanceData(false), defaultCurrency);

  useEffect(() => {
    if (user?.currency) {
      const uCurr = user.currency.toUpperCase();
      setCurrency(uCurr);
      setFromCurrency(uCurr);
      setToCurrency(uCurr);
    }
  }, [user?.currency]);

  // Open Log Income / Log Expense modal with default currency
  const openTransactionModal = (type = 'expense') => {
    setEditingTransactionId(null);
    setFormType(type);
    setFormDate(selectedDate || getFormattedDate());
    setTitle('');
    setAmount('');
    setCurrency(defaultCurrency);
    const defaultCat = type === 'income' ? 'Salary & Wages' : 'Food & Dining';
    const subList = type === 'income' ? NESTED_INCOME_CATEGORIES[defaultCat] : NESTED_EXPENSE_CATEGORIES[defaultCat];
    setCategory(defaultCat);
    setSubCategory(subList && subList.length > 0 ? subList[0] : '');
    setPaymentMethod('Debit Card');
    setNotes('');
    setIsTransactionModalOpen(true);
  };

  const chooseCategory = (type, name) => {
    const list = type === 'income' ? NESTED_INCOME_CATEGORIES : NESTED_EXPENSE_CATEGORIES;
    setCategory(name);
    setSubCategory(list[name]?.[0] || '');
  };

  // Expense and income have their own categories.
  const chooseType = (type) => {
    if (type === formType) return;
    setFormType(type);
    chooseCategory(type, type === 'income' ? 'Salary & Wages' : 'Food & Dining');
  };

  const handleEditTransaction = (tx) => {
    if (tx.type === 'transfer') {
      openTransferEdit(tx);
      return;
    }
    setEditingTransactionId(tx._id);
    setFormType(tx.type || 'expense');
    setFormDate(tx.date || getFormattedDate());
    setTitle(name(tx.title) || '');
    setAmount(tx.amount !== undefined ? tx.amount.toString() : '');
    setCurrency(tx.currency || defaultCurrency);
    setCategory(tx.category || 'Food & Dining');
    setSubCategory(tx.subCategory || '');
    setPaymentMethod(tx.paymentMethod || 'Debit Card');
    setNotes(tx.notes || '');
    setIsTransactionModalOpen(true);
  };

  // A transfer has two sides, so it is edited in its own form.
  const openTransferEdit = (tx) => {
    const from = tx.currency || defaultCurrency;
    const to = tx.toCurrency || from;
    setEditingTransactionId(tx._id);
    setTransferDate(tx.date || getFormattedDate());
    // A title the app wrote is left empty, so it is written again to match.
    setTransferTitle(/^(Transfer|Exchange): /.test(tx.title || '') ? '' : name(tx.title) || '');
    setFromMethod(tx.paymentMethod || 'Bank Transfer');
    setToMethod(tx.toPaymentMethod || tx.paymentMethod || 'Cash');
    setFromCurrency(from);
    setToCurrency(to);
    setFromAmount(String(tx.amount ?? ''));
    setToAmount(String(tx.toAmount ?? tx.amount ?? ''));
    setIsCustomRate(from !== to);
    setTransferNotes(tx.notes || '');
    setIsTransferModalOpen(true);
  };

  // Open Transfer / Exchange Modal
  const openTransferModal = (initFromCurr = null, initToCurr = null) => {
    setEditingTransactionId(null);
    setTransferDate(selectedDate || getFormattedDate());
    setTransferTitle('');
    setFromMethod('Bank Transfer');
    setToMethod('Cash');
    const sourceCurr = initFromCurr || defaultCurrency;
    const destCurr = initToCurr || (initFromCurr && initFromCurr !== defaultCurrency ? defaultCurrency : defaultCurrency);
    setFromCurrency(sourceCurr);
    setToCurrency(destCurr);
    setFromAmount('');
    setToAmount('');
    setIsCustomRate(false);
    setTransferNotes('');
    setIsTransferModalOpen(true);
  };

  // Handle fromAmount typing & auto-conversion
  const handleFromAmountChange = (val) => {
    setFromAmount(val);
    if (!isCustomRate) {
      if (fromCurrency === toCurrency) {
        setToAmount(val);
      } else if (val && !isNaN(Number(val))) {
        setToAmount(convertAmount(val, fromCurrency, toCurrency));
      } else {
        setToAmount('');
      }
    }
  };

  // Handle toAmount manual override
  const handleToAmountChange = (val) => {
    setToAmount(val);
    if (fromCurrency !== toCurrency) {
      setIsCustomRate(true);
    }
  };

  // Reset to reference rate
  const resetToMarketRate = () => {
    setIsCustomRate(false);
    if (fromAmount && !isNaN(Number(fromAmount))) {
      setToAmount(convertAmount(fromAmount, fromCurrency, toCurrency));
    }
  };

  // Swap currencies & payment methods back and forth
  const handleSwapCurrenciesAndMethods = () => {
    const prevFromCurr = fromCurrency;
    const prevToCurr = toCurrency;
    const prevFromMethod = fromMethod;
    const prevToMethod = toMethod;
    const prevFromAmt = fromAmount;
    const prevToAmt = toAmount;

    setFromCurrency(prevToCurr);
    setToCurrency(prevFromCurr);
    setFromMethod(prevToMethod);
    setToMethod(prevFromMethod);
    setIsCustomRate(false);

    // Swap amounts and re-estimate
    if (prevToAmt && !isNaN(Number(prevToAmt))) {
      setFromAmount(prevToAmt);
      if (prevToCurr === prevFromCurr) {
        setToAmount(prevToAmt);
      } else {
        setToAmount(convertAmount(prevToAmt, prevToCurr, prevFromCurr));
      }
    } else if (prevFromAmt && !isNaN(Number(prevFromAmt))) {
      setFromAmount(prevFromAmt);
      setToAmount(convertAmount(prevFromAmt, prevToCurr, prevFromCurr));
    }
  };

  const handleFromCurrencyChange = (newFrom) => {
    setFromCurrency(newFrom);
    if (!availableCurrencies.includes(newFrom)) {
      setCustomCurrencies((prev) => Array.from(new Set([...prev, newFrom])));
    }
    if (!isCustomRate && fromAmount && !isNaN(Number(fromAmount))) {
      if (newFrom === toCurrency) {
        setToAmount(fromAmount);
      } else {
        setToAmount(convertAmount(fromAmount, newFrom, toCurrency));
      }
    }
  };

  const handleToCurrencyChange = (newTo) => {
    setToCurrency(newTo);
    if (!availableCurrencies.includes(newTo)) {
      setCustomCurrencies((prev) => Array.from(new Set([...prev, newTo])));
    }
    if (!isCustomRate && fromAmount && !isNaN(Number(fromAmount))) {
      if (fromCurrency === newTo) {
        setToAmount(fromAmount);
      } else {
        setToAmount(convertAmount(fromAmount, fromCurrency, newTo));
      }
    }
  };

  const handleCreateTransaction = async () => {
    if (!amount || isNaN(Number(amount))) return;

    // A title the app wrote is shown translated; left as it is, it stays as saved.
    const saved = transactions.find((tx) => tx._id === editingTransactionId)?.title;
    const payload = {
      date: formDate,
      type: formType,
      title: (saved && title === name(saved) ? saved : title.trim()) || (subCategory ? `${category} (${subCategory})` : category),
      amount: Number(amount),
      currency,
      category,
      subCategory: subCategory || undefined,
      paymentMethod,
      notes: notes.trim(),
    };

    if (!user) {
      const mockTx = {
        _id: editingTransactionId || `guest-tx-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingTransactionId) {
        setTransactions((prev) => prev.map((t) => (t._id === editingTransactionId ? mockTx : t)));
        notifyGuestAction();
      } else {
        setTransactions((prev) => [mockTx, ...prev]);
        notifyGuestAction();
      }
      setIsTransactionModalOpen(false);
      return;
    }

    try {
      if (editingTransactionId) {
        const res = await api.put(`/finance/transactions/${editingTransactionId}`, payload);
        setIsTransactionModalOpen(false);
        if (res.data) {
          setTransactions((prev) =>
            prev.map((t) => (t._id === editingTransactionId ? res.data : t))
          );
        }
        notifyUpdated('Transaction');
      } else {
        const res = await api.post('/finance/transactions', payload);
        setIsTransactionModalOpen(false);
        if (res.data) setTransactions((prev) => [res.data, ...prev]);
        notifyCreated('Transaction');
      }
      fetchFinanceData(false);
    } catch (err) {
      console.error('Failed to log transaction', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleCreateTransfer = async () => {
    if (!fromAmount || isNaN(Number(fromAmount))) return;

    const numFromAmount = Number(fromAmount);
    const numToAmount = toAmount && !isNaN(Number(toAmount))
      ? Number(toAmount)
      : numFromAmount;

    const isCrossCurrency = fromCurrency !== toCurrency;
    const autoTitle = isCrossCurrency
      ? `Exchange: ${numFromAmount} ${fromCurrency} → ${numToAmount} ${toCurrency}`
      : `Transfer: ${fromMethod} → ${toMethod}`;

    const transferPayload = {
      date: transferDate,
      title: transferTitle.trim() || autoTitle,
      type: 'transfer',
      fromPaymentMethod: fromMethod,
      toPaymentMethod: toMethod,
      fromCurrency,
      toCurrency,
      fromAmount: numFromAmount,
      toAmount: numToAmount,
      amount: numFromAmount,
      currency: fromCurrency,
      paymentMethod: fromMethod,
      category: 'Transfer',
      notes: transferNotes.trim(),
    };

    if (!user) {
      const mockTransfer = {
        _id: editingTransactionId || `guest-transfer-${Date.now()}`,
        ...transferPayload,
        createdAt: new Date().toISOString(),
      };
      setTransactions((prev) => (editingTransactionId ? prev.map((tx) => (tx._id === editingTransactionId ? mockTransfer : tx)) : [mockTransfer, ...prev]));
      setIsTransferModalOpen(false);
      notifyGuestAction();
      return;
    }

    try {
      if (editingTransactionId) {
        const res = await api.put(`/finance/transactions/${editingTransactionId}`, transferPayload);
        setIsTransferModalOpen(false);
        if (res.data) setTransactions((prev) => prev.map((tx) => (tx._id === editingTransactionId ? res.data : tx)));
        notifyUpdated('Transfer');
      } else {
        const res = await api.post('/finance/transfer', transferPayload);
        setIsTransferModalOpen(false);
        if (res.data) setTransactions((prev) => [res.data, ...prev]);
        notifyCreated('Transfer');
      }
      fetchFinanceData(false);
    } catch (err) {
      console.error('Failed to transfer funds', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDeleteTransaction = async (targetId) => {
    const isConfirmed = await confirmDelete('transaction', name(transactions.find((tx) => tx._id === targetId)?.title));
    if (!isConfirmed) return;

    setTransactions((prev) => prev.filter((tx) => tx._id !== targetId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/finance/transactions/${targetId}`);
      notifyDeleted('Transaction');
      fetchFinanceData(false);
    } catch (err) {
      console.error('Failed to delete transaction', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchFinanceData(false);
    }
  };


  // Filtered Ledger List
  const filteredTransactions = transactions.filter((tx) => {
    if (filterType !== 'all' && tx.type !== filterType) return false;
    if (filterCurrency !== 'all') {
      const matchFrom = tx.currency === filterCurrency;
      const matchTo = tx.toCurrency === filterCurrency;
      if (!matchFrom && !matchTo) return false;
    }
    return true;
  });

  // Calculate rate references for transfer modal
  const referenceRate = getConversionRate(fromCurrency, toCurrency);
  const appliedRate = isCustomRate && Number(fromAmount) > 0 && Number(toAmount) > 0 ? Number(toAmount) / Number(fromAmount) : referenceRate;
  const formCategories = formType === 'income' ? NESTED_INCOME_CATEGORIES : NESTED_EXPENSE_CATEGORIES;
  // Keeps a category that is no longer on the list when an old entry is edited.
  const withCurrent = (list, current) => (current && !list.includes(current) ? [current, ...list] : list);
  const isCrossCurrency = fromCurrency !== toCurrency;

  // Active Multi-Currency Holdings
  const activeCurrencies = Object.keys(summary.currencyTotals || {}).filter(
    (c) => summary.currencyTotals[c]?.balance !== 0 || c === defaultCurrency
  );
  if (!activeCurrencies.includes(defaultCurrency)) {
    activeCurrencies.unshift(defaultCurrency);
  }

  // Numbers for the top tiles, converted to the display currency.
  const activeDate = selectedDate || getFormattedDate();
  const money = (n) => formatMoney(n, displayCurrency, language);
  const totalIncome = summary.totalIncome || 0;
  const totalExpenses = summary.totalExpenses || 0;
  const accountCount = Object.keys(summary.methodBalances || {}).length;
  const expensesIn = (match) =>
    transactions
      .filter((tx) => tx.type === 'expense' && match(tx.date || ''))
      .reduce((sum, tx) => sum + (Number(convertAmount(tx.amount, tx.currency || displayCurrency, displayCurrency)) || 0), 0);
  const txMoney = (n, c) => formatMoney(n, c || displayCurrency, language);
  const spentToday = expensesIn((d) => d === activeDate);
  const spentMonth = expensesIn((d) => d.slice(0, 7) === activeDate.slice(0, 7));
  const blurProps = (id) => ({
    blurred: isCardBlurred(id),
    onToggleBlur: () => toggleCardBlur(id),
    blurLabel: isCardBlurred(id) ? t('today.show', 'Show') : t('today.hide', 'Hide'),
  });

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('money.title', 'Money')}
        subtitle={t('money.subtitle', 'Everything shown in {c}').replace('{c}', currencyIs(displayCurrency))}
        actions={
          <>
            <button
              type="button"
              onClick={togglePageBlur}
              aria-pressed={isPageBlurred}
              aria-label={isPageBlurred ? t('today.unblur', 'Show numbers') : t('today.blur', 'Hide numbers')}
              className={`${pill.base} max-sm:w-11 max-sm:px-0 rounded-full ${isPageBlurred ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]' : pill.surface}`}
            >
              {isPageBlurred ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{isPageBlurred ? t('today.unblur', 'Show numbers') : t('today.blur', 'Hide numbers')}</span>
            </button>
            <button type="button" onClick={() => openTransferModal()} className={`${pill.base} ${pill.surface} max-sm:px-3.5 rounded-full`}>
              <ArrowRightLeft className="hidden sm:block w-4 h-4" aria-hidden="true" />
              {t('money.transfer', 'Transfer')}
            </button>
            <button type="button" onClick={() => openTransactionModal('income')} className={`${pill.base} ${pill.surface} max-sm:px-3.5 rounded-full`}>
              <ArrowUpRight className="hidden sm:block w-4 h-4" aria-hidden="true" />
              {t('money.income', 'Income')}
            </button>
            <button type="button" onClick={() => openTransactionModal('expense')} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('money.expense', 'Expense')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchFinanceData(false)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Net balance */}
        <Tile tone="ink" title={t('money.net', 'Net balance')} className="col-span-2 lg:row-span-2" {...blurProps('netWealth')}>
          <Big className="text-[3rem] break-all">{money(summary.netSavings)}</Big>
          {totalIncome > 0 ? (
            <>
              <Bar value={totalExpenses / totalIncome} color={totalExpenses > totalIncome ? '#F2876F' : '#3DBFA8'} height={12} label={t('money.spentShare', 'Share of income spent')} />
              <Meta className="text-[var(--tile-ink-muted)]">
                {t('money.spentOfIncome', 'You have spent {p}% of what came in.').replace('{p}', percent((totalExpenses / totalIncome) * 100))}
              </Meta>
            </>
          ) : (
            <Meta className="text-[var(--tile-ink-muted)]">{t('money.noIncome', 'Add income to see how much you keep.')}</Meta>
          )}
          <dl className="grid grid-cols-2 gap-3 mt-auto">
            <div className="rounded-[18px] bg-white/[.07] p-3.5">
              <dt className="text-[13px] text-[var(--tile-ink-muted)]">{t('money.accounts', 'Accounts')}</dt>
              <dd className="font-heading text-2xl font-extrabold">{num(accountCount)}</dd>
            </div>
            <div className="rounded-[18px] bg-white/[.07] p-3.5">
              <dt className="text-[13px] text-[var(--tile-ink-muted)]">{t('money.currencies', 'Currencies')}</dt>
              <dd className="font-heading text-2xl font-extrabold">{num(activeCurrencies.length)}</dd>
            </div>
          </dl>
        </Tile>

        <Tile tone="coral" title={t('today.spentToday', 'Spent today')} {...blurProps('spentToday')}>
          <Big className="break-all">{money(spentToday)}</Big>
          <Meta className="mt-auto">{t('money.dayOf', 'On {date}').replace('{date}', formatLongDate(activeDate, language, { day: 'numeric', month: 'short' }))}</Meta>
        </Tile>
        <Tile title={t('today.thisMonth', 'This month')} {...blurProps('spentMonth')}>
          <Big className="break-all">{money(spentMonth)}</Big>
          <Meta className="mt-auto text-muted">{t('money.monthHint', 'Spent so far this month')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('money.totalIncome', 'All income')} {...blurProps('totalIncome')}>
          <Big className="break-all">{money(totalIncome)}</Big>
          <Meta className="mt-auto">{t('money.allRecorded', 'Everything recorded')}</Meta>
        </Tile>
        <Tile tone="indigo" title={t('money.totalExpenses', 'All expenses')} {...blurProps('totalExpenses')}>
          <Big className="break-all">{money(totalExpenses)}</Big>
          <Meta className="mt-auto">{t('money.allRecorded', 'Everything recorded')}</Meta>
        </Tile>
      </div>

      {/* Filter Bar & Transactions List */}
      <Card
        title={t('logs.transactions')}
        subtitle={t('islamic.fastHistorySubtitle')}
        icon={CreditCard}
        allowBlur={true}
        isBlurred={isCardBlurred('ledger')}
        onToggleBlur={() => toggleCardBlur('ledger')}
      >
        <div className="flex items-center gap-2 mb-4">
          <select
            value={filterCurrency}
            onChange={(e) => setFilterCurrency(e.target.value)}
            aria-label={t('logs.currency')}
            className="select-base text-xs py-1.5 px-2.5 rounded-xl flex-1 min-w-0 sm:flex-none sm:w-44 font-medium"
          >
            <option value="all">{t('logs.allCurrencies')}</option>
            {availableCurrencies.map((c) => (
              <option key={c} value={c}>
                {currencyLabel(c, language)}
              </option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label={t('logs.type')}
            className="select-base text-xs py-1.5 px-2.5 rounded-xl flex-1 min-w-0 sm:flex-none sm:w-44 font-medium"
          >
            <option value="all">{t('logs.allTypes')}</option>
            <option value="income">{t('money.income')}</option>
            <option value="expense">{t('money.expense')}</option>
            <option value="transfer">{t('money.transfer')}</option>
          </select>
        </div>
        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : filteredTransactions.length === 0 ? (
          transactions.length > 0 ? (
            <p className="text-sm text-muted py-6 text-center">{t('logs.noMatch')}</p>
          ) : (
            <EmptyState
              icon={Wallet}
              title={t('logs.noTransactions')}
              description={t('logs.noTransactionsHint')}
              actionText={t('money.expense')}
              onAction={() => openTransactionModal('expense')}
            />
          )
        ) : (
          <>
            <LogDays entries={filteredTransactions.slice(0, visibleCount)} inCard>
              {(tx) => {
                const isTransfer = tx.type === 'transfer';
                const isExchange = isTransfer && tx.toCurrency && tx.currency !== tx.toCurrency;
                const isIncome = tx.type === 'income';
                const method = tx.paymentMethod || 'Debit Card';
                const amount = txMoney(tx.amount, tx.currency);
                return (
                  <LogRow
                    key={tx._id}
                    icon={isTransfer ? ArrowRightLeft : isIncome ? ArrowDownLeft : ArrowUpRight}
                    tone={isTransfer ? 'indigo' : isIncome ? 'teal' : 'coral'}
                    title={name(tx.title || tx.category) || t(`money.${tx.type}`)}
                    meta={[
                      isExchange ? t('logs.exchange') : t(`money.${tx.type}`),
                      tx.category !== tx.title && tx.title && !isTransfer && name(tx.category),
                      isTransfer && tx.toPaymentMethod
                        ? t('logs.transferBetween').replace('{a}', name(method)).replace('{b}', name(tx.toPaymentMethod))
                        : name(method),
                    ]}
                    value={<span dir={amountDir}>{isTransfer ? amount : `${isIncome ? '+' : '−'}${amount}`}</span>}
                    valueNote={isExchange && <span dir={amountDir}>{isRTL ? '←' : '→'} {txMoney(tx.toAmount ?? tx.amount, tx.toCurrency)}</span>}
                    valueTone={isTransfer ? 'indigo' : isIncome ? 'teal' : 'plain'}
                    note={tx.notes}
                    onEdit={() => handleEditTransaction(tx)}
                    onDelete={() => handleDeleteTransaction(tx._id)}
                  />
                );
              }}
            </LogDays>
            <ShowMore total={filteredTransactions.length} visible={visibleCount} onMore={() => setVisibleCount((n) => n + 15)} />
          </>
        )}
      </Card>

      {/* 2-Column Side-by-Side: Multi-Currency Holdings & Payment Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-7 items-stretch">
        {/* Left Col: Multi-Currency Asset Holdings & Vaults */}
        <div className="flex flex-col">
          <Card
            hover
            className="h-full flex flex-col justify-between"
            title={t('money.byCurrency')}
            subtitle={t('money.subtitle').replace('{c}', currencyIs(displayCurrency))}
            icon={Coins}
            allowBlur={true}
            isBlurred={isCardBlurred('multiCurrency')}
            onToggleBlur={() => toggleCardBlur('multiCurrency')}
            action={
              <Button
                variant="secondary"
                size="xs"
                icon={ArrowRightLeft}
                onClick={() => openTransferModal()}
              >
                {t('logs.exchange')}
              </Button>
            }
          >
            <div className="flex flex-col justify-between h-full space-y-3 mt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeCurrencies.map((c) => {
                  const holding = summary.currencyTotals?.[c] || { balance: 0, balanceInTarget: 0 };
                  const bal = holding.balance || 0;
                  const balInTarget = holding.balanceInTarget !== undefined ? holding.balanceInTarget : bal;
                  const sym = /\p{L}/u.test(CURRENCY_SYMBOLS[c] || c) ? null : CURRENCY_SYMBOLS[c];

                  return (
                    <div
                      key={c}
                      className="p-3 rounded-[22px] bg-subtle/80 flex flex-col justify-between relative overflow-hidden group hover:border-accent/40 hover:bg-surface transition-all "
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-2xl bg-accent/10 text-accent font-extrabold text-xs flex items-center justify-center">
                            {sym || <Coins className="w-3.5 h-3.5" aria-hidden="true" />}
                          </span>
                          <div>
                            <span className="text-xs font-bold text-primary block leading-tight">
                              {currencyIs(c)}
                            </span>
                            {c === defaultCurrency ? (
                              <span className="text-xs font-bold text-accent block">
                                {t('money.mainCurrency')}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <button
                          onClick={() => openTransferModal(c)}
                          className="text-[13px] font-bold text-accent hover:underline flex items-center gap-1 opacity-80 hover:opacity-100 cursor-pointer"
                          title={t('money.exchangeFrom').replace('{c}', currencyIs(c))}
                        >
                          {t('logs.exchange')}
                        </button>
                      </div>

                      <div className="mt-2.5">
                        <div
                          className={`text-base font-extrabold tracking-tight truncate ${
                            bal >= 0 ? 'text-primary' : 'text-[var(--color-danger)]'
                          }`}
                        >
                          <span dir={amountDir}>{formatMoney(bal, c, language)}</span>
                        </div>
                        {c !== displayCurrency && (
                          <div className="text-[13px] text-secondary mt-0.5 font-medium">
                            ≈ <span dir={amountDir}>{money(balInTarget || 0)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary Valuation Pill */}
              <div className="p-2.5 rounded-2xl bg-accent/5 border border-accent/15 text-[13px] text-secondary flex items-center justify-between">
                <span className="font-medium">{t('common.total')}</span>
                <span className="font-extrabold text-primary">
                  <span dir={amountDir}>{money(summary.netSavings || 0)}</span>
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Col: Payment Method & Account Balances */}
        <div className="flex flex-col">
          <Card
            hover
            className="h-full flex flex-col justify-between"
            title={t('money.accounts')}
            subtitle={t('money.subtitle').replace('{c}', currencyIs(displayCurrency))}
            icon={Layers}
            allowBlur={true}
            isBlurred={isCardBlurred('paymentMethods')}
            onToggleBlur={() => toggleCardBlur('paymentMethods')}
          >
            <div className="flex flex-col justify-between h-full space-y-3 mt-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PAYMENT_METHODS.map((method) => {
                  const bal = summary.methodBalances?.[method] || 0;
                  const IconComp = METHOD_ICONS[method] || Wallet;
                  const displayName = name(method).replace(' (bKash/Nagad)', '');

                  return (
                    <div
                      key={method}
                      className="p-3 rounded-[22px] bg-subtle/80 flex flex-col justify-between group hover:border-theme-strong hover:bg-surface transition-all "
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <div className="w-5 h-5 rounded-xl bg-subtle flex items-center justify-center text-secondary group-hover:text-primary transition-colors shrink-0">
                          <IconComp className="w-3 h-3" />
                        </div>
                        <span className="text-xs font-bold text-secondary truncate block">
                          {displayName}
                        </span>
                      </div>
                      <div
                        className={`text-sm sm:text-base font-extrabold tracking-tight truncate ${
                          bal >= 0 ? 'text-primary' : 'text-[var(--color-danger)]'
                        }`}
                      >
                        <span dir={amountDir}>{money(bal)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          </Card>
        </div>
      </div>

      {/* Income / Expense Modal */}
      <Modal
        isOpen={isTransactionModalOpen}
        onClose={() => setIsTransactionModalOpen(false)}
        title={editingTransactionId ? t('finance.editTransaction') : formType === 'income' ? t('finance.logIncome') : t('finance.logExpense')}
        icon={Wallet}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleCreateTransaction}>
          {!editingTransactionId && (
            <Choices
              as="segment"
              value={formType}
              onChange={chooseType}
              options={[
                { value: 'expense', label: t('form.expense') },
                { value: 'income', label: t('form.income') },
              ]}
            />
          )}

          <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3">
            <NumberField label={t('form.amount')} min={0.01} placeholder="0.00" value={amount} onChange={setAmount} inputClassName="!text-xl !font-extrabold" required data-autofocus />
            <CurrencySelectorInput label={t('finance.currency')} value={currency} onChange={setCurrency} availableCurrencies={availableCurrencies} />
          </div>

          <Field label={t('form.description')} optional>
            <input type="text" placeholder={t('finance.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} className="input-base" />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <Field label={t('common.category')}>
              <select value={category} onChange={(e) => chooseCategory(formType, e.target.value)} className="select-base">
                {withCurrent(Object.keys(formCategories), category).map((cat) => <option key={cat} value={cat}>{name(cat)}</option>)}
              </select>
            </Field>
            {formCategories[category] && (
              <Field label={t('finance.subcategory')}>
                <select value={subCategory} onChange={(e) => setSubCategory(e.target.value)} className="select-base">
                  {!subCategory && <option value="">{t('common.none')}</option>}
                  {withCurrent(formCategories[category], subCategory).map((sub) => <option key={sub} value={sub}>{name(sub)}</option>)}
                </select>
              </Field>
            )}
            <Field label={t('finance.paymentMethod')}>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="select-base">
                {withCurrent(PAYMENT_METHODS, paymentMethod).map((m) => <option key={m} value={m}>{name(m)}</option>)}
              </select>
            </Field>
            <DateInput label={t('finance.txDate')} value={formDate} onChange={setFormDate} required />
          </div>

          <Field label={t('common.notes')} optional>
            <input type="text" placeholder={t('finance.txNotesPlaceholder')} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-base" />
          </Field>

          <ModalFooter submitLabel={editingTransactionId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* Transfer between accounts, or from one currency to another */}
      <Modal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        title={editingTransactionId ? t('finance.editTransfer') : t('finance.transferFunds')}
        subtitle={t('finance.transferSubtitle')}
        icon={ArrowRightLeft}
        tone="teal"
        size="lg"
      >
        <ModalForm onSubmit={handleCreateTransfer}>
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 sm:gap-3 items-center">
            <fieldset className="min-w-0 p-4 rounded-[20px] bg-subtle flex flex-col gap-4">
              <legend className="sr-only">{t('finance.fromSend')}</legend>
              <span className="text-base font-bold text-primary" aria-hidden="true">{t('finance.fromSend')}</span>
              <NumberField label={t('finance.amountToSend')} unit={currencyUnit(fromCurrency, language)} min={0.01} placeholder="0.00" value={fromAmount} onChange={handleFromAmountChange} inputClassName="!text-xl !font-extrabold" required data-autofocus />
              <Field label={t('finance.fromMethod')}>
                <select value={fromMethod} onChange={(e) => setFromMethod(e.target.value)} className="select-base">
                  {withCurrent(PAYMENT_METHODS, fromMethod).map((m) => <option key={m} value={m}>{name(m)}</option>)}
                </select>
              </Field>
              <CurrencySelectorInput label={t('finance.sendCurrency')} value={fromCurrency} onChange={handleFromCurrencyChange} availableCurrencies={availableCurrencies} />
            </fieldset>

            <button
              type="button"
              onClick={handleSwapCurrenciesAndMethods}
              className="w-11 h-11 mx-auto rounded-full bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              title={t('finance.swapCurrencies')}
              aria-label={t('finance.swapCurrencies')}
            >
              <ArrowRightLeft className="w-5 h-5 max-sm:rotate-90" aria-hidden="true" />
            </button>

            <fieldset className="min-w-0 p-4 rounded-[20px] bg-subtle flex flex-col gap-4">
              <legend className="sr-only">{t('finance.toReceive')}</legend>
              <span className="text-base font-bold text-primary" aria-hidden="true">{t('finance.toReceive')}</span>
              <NumberField label={t('finance.amountReceived')} unit={currencyUnit(toCurrency, language)} min={0.01} placeholder="0.00" value={toAmount} onChange={handleToAmountChange} inputClassName="!text-xl !font-extrabold" required />
              <Field label={t('finance.toMethod')}>
                <select value={toMethod} onChange={(e) => setToMethod(e.target.value)} className="select-base">
                  {withCurrent(PAYMENT_METHODS, toMethod).map((m) => <option key={m} value={m}>{name(m)}</option>)}
                </select>
              </Field>
              <CurrencySelectorInput label={t('finance.receiveCurrency')} value={toCurrency} onChange={handleToCurrencyChange} availableCurrencies={availableCurrencies} />
            </fieldset>
          </div>

          {isCrossCurrency && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1 text-sm text-secondary">
              <span>
                {t(isCustomRate ? 'finance.customUserRate' : 'finance.marketReference')}:{' '}
                <strong className="text-primary" dir={amountDir}>{num(1)} {currencyUnit(fromCurrency, language)} = {num(appliedRate, { maximumFractionDigits: appliedRate >= 100 ? 2 : 4 })} {currencyUnit(toCurrency, language)}</strong>
              </span>
              {isCustomRate && <LabelAction onClick={resetToMarketRate}>{t('finance.resetMarketRate')}</LabelAction>}
            </div>
          )}

          <DateInput label={t('finance.transferDate')} value={transferDate} onChange={setTransferDate} required />

          <More>
            <Field label={t('finance.transferTitle')} optional>
              <input type="text" value={transferTitle} onChange={(e) => setTransferTitle(e.target.value)} className="input-base" />
            </Field>
            <Field label={t('common.notes')} optional>
              <input type="text" placeholder={t('finance.transferNotesPlaceholder')} value={transferNotes} onChange={(e) => setTransferNotes(e.target.value)} className="input-base" />
            </Field>
          </More>

          <ModalFooter submitLabel={editingTransactionId ? t('settings.saveChanges') : isCrossCurrency ? t('finance.executeExchange') : t('finance.executeTransfer')} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default FinanceTracker;
