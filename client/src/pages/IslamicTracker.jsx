import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { DateInput } from '../components/DateInput';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { PrayerLogPrompt } from '../components/PrayerLogPrompt';
import { PrayerTimesTile } from '../components/PrayerTimesTile';
import { AdhkarCounter } from '../components/AdhkarCounter';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatHijri, formatLongDate, formatNumber } from '../utils/hijri';
import {
  CheckCircle2,
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  Sun,
  Moon,
  ShieldCheck,
  Quote,
} from 'lucide-react';

const DAILY_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// How each salah status shows on the Deen tiles.
const SALAH_LOOK = {
  pending: { key: 'today.status.pending', fallback: 'Tap when prayed', color: 'rgba(255,255,255,.18)' },
  unlogged: { key: 'today.status.pending', fallback: 'Tap when prayed', color: 'rgba(255,255,255,.18)' },
  onTime: { key: 'today.status.onTime', fallback: 'On time', color: '#3DBFA8' },
  jamaah: { key: 'today.status.jamaah', fallback: "Jama'ah", color: '#3DBFA8' },
  late: { key: 'today.status.late', fallback: 'Late', color: '#F0A85A' },
  qada: { key: 'today.status.qada', fallback: 'Qada', color: '#F0A85A' },
  missed: { key: 'today.status.missed', fallback: 'Missed', color: '#F2876F' },
};

export const IslamicTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();


  const [salahLogs, setSalahLogs] = useState(() => getLocalCache(`/islamic/salah?date=${activeDate}`)?.data || []);
  const [qadaLogs, setQadaLogs] = useState(() => getLocalCache('/islamic/qada')?.data || []);
  const [vows, setVows] = useState(() => getLocalCache('/islamic/vows')?.data || []);
  const [hadiths, setHadiths] = useState(() => getLocalCache('/islamic/hadith')?.data || []);
  const [quranLogs, setQuranLogs] = useState(() => getLocalCache(`/islamic/quran?date=${activeDate}`)?.data || []);
  const [adhkarLog, setAdhkarLog] = useState(() => getLocalCache(`/islamic/adhkar?date=${activeDate}`)?.data || { morningCompleted: false, eveningCompleted: false });
  const [todayFast, setTodayFast] = useState(() => getLocalCache(`/islamic/fasts?date=${activeDate}`)?.data?.[0] || null);
  const [fastSummary, setFastSummary] = useState(() => getLocalCache('/islamic/fasts/summary')?.data || {
    totalCompleted: 0,
    ramadanCount: 0,
    sunnahCount: 0,
    qadaCount: 0,
    nazrCount: 0,
    breakdown: {},
  });
  const [loading, setLoading] = useState(() => !getLocalCache(`/islamic/salah?date=${activeDate}`));

  // Modals State
  const [isVowModalOpen, setIsVowModalOpen] = useState(false);
  const [editingVowId, setEditingVowId] = useState(null);
  const [vowDescription, setVowDescription] = useState('');
  const [vowTargetDate, setVowTargetDate] = useState('');

  const [isHadithModalOpen, setIsHadithModalOpen] = useState(false);
  const [editingHadithId, setEditingHadithId] = useState(null);
  const [hadithText, setHadithText] = useState('');
  const [hadithNarrator, setHadithNarrator] = useState('');
  const [hadithReference, setHadithReference] = useState('');
  const [hadithReflection, setHadithReflection] = useState('');

  const [isQuranModalOpen, setIsQuranModalOpen] = useState(false);
  const [editingQuranId, setEditingQuranId] = useState(null);
  const [quranSurah, setQuranSurah] = useState('');
  const [quranPages, setQuranPages] = useState('');
  const [quranAyats, setQuranAyats] = useState('');

  const fetchData = useCallback(async (showLoading = true) => {
    const hasCache = getLocalCache(`/islamic/salah?date=${activeDate}`);
    if (showLoading && !hasCache) setLoading(true);

    try {
      const [
        salahRes,
        qadaRes,
        vowsRes,
        hadithRes,
        quranRes,
        adhkarRes,
        fastRes,
        fastSummaryRes,
      ] = await Promise.all([
        api.get(`/islamic/salah?date=${activeDate}`),
        api.get('/islamic/qada'),
        api.get('/islamic/vows'),
        api.get('/islamic/hadith'),
        api.get(`/islamic/quran?date=${activeDate}`),
        api.get(`/islamic/adhkar?date=${activeDate}`),
        api.get(`/islamic/fasts?date=${activeDate}`).catch(() => ({ data: [] })),
        api.get('/islamic/fasts/summary').catch(() => ({ data: null })),
      ]);

      setLocalCache(`/islamic/salah?date=${activeDate}`, salahRes.data || []);
      setLocalCache('/islamic/qada', qadaRes.data || []);
      setLocalCache('/islamic/vows', vowsRes.data || []);
      setLocalCache('/islamic/hadith', hadithRes.data || []);
      setLocalCache(`/islamic/quran?date=${activeDate}`, quranRes.data || []);
      setLocalCache(`/islamic/adhkar?date=${activeDate}`, adhkarRes.data || { morningCompleted: false, eveningCompleted: false });
      if (fastRes.data) setLocalCache(`/islamic/fasts?date=${activeDate}`, fastRes.data);
      if (fastSummaryRes.data) setLocalCache('/islamic/fasts/summary', fastSummaryRes.data);

      setSalahLogs(salahRes.data || []);
      setQadaLogs(qadaRes.data || []);
      setVows(vowsRes.data || []);
      setHadiths(hadithRes.data || []);
      setQuranLogs(quranRes.data || []);
      setAdhkarLog(adhkarRes.data || { morningCompleted: false, eveningCompleted: false });
      setTodayFast(fastRes.data?.[0] || null);
      setFastSummary(
        fastSummaryRes.data || {
          totalCompleted: 0,
          ramadanCount: 0,
          sunnahCount: 0,
          qadaCount: 0,
          nazrCount: 0,
          breakdown: {},
        }
      );
    } catch (err) {
      console.error('Failed to fetch Islamic dashboard data', err);
    } finally {
      setLoading(false);
    }
  }, [activeDate]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);

  // Answered on the question a notification opened.
  const handlePrayerRecorded = (date, prayer, status) => {
    if (date !== activeDate) return;
    setSalahLogs((prev) => [...prev.filter((l) => (l.prayerName || l.salah) !== prayer), { salah: prayer, status, date }]);
  };

  // Instant 0ms Optimistic Adhkar Toggle
  const handleToggleAdhkar = async (type) => {
    const isMorning = type === 'morning';
    const newVal = isMorning ? !adhkarLog.morningCompleted : !adhkarLog.eveningCompleted;

    setAdhkarLog((prev) => ({
      ...prev,
      morningCompleted: isMorning ? newVal : prev.morningCompleted,
      eveningCompleted: !isMorning ? newVal : prev.eveningCompleted,
    }));

    if (!user) {
      notifyGuestAction('Adhkar', newVal ? 'marked completed' : 'marked incomplete');
      return;
    }

    const payload = {
      date: activeDate,
      morningCompleted: isMorning ? newVal : adhkarLog.morningCompleted,
      eveningCompleted: !isMorning ? newVal : adhkarLog.eveningCompleted,
    };

    try {
      await api.post('/islamic/adhkar', payload);
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to toggle adhkar', err);
      fetchData(false);
    }
  };

  // --- Hadiths Handlers ---
  const openCreateHadithModal = () => {
    setEditingHadithId(null);
    setHadithText('');
    setHadithNarrator('');
    setHadithReference('');
    setHadithReflection('');
    setIsHadithModalOpen(true);
  };

  const handleEditHadith = (h) => {
    setEditingHadithId(h._id);
    setHadithText(h.text || '');
    setHadithNarrator(h.narrator || '');
    setHadithReference(h.reference || '');
    setHadithReflection(h.reflection || '');
    setIsHadithModalOpen(true);
  };

  const handleCreateHadith = async (e) => {
    e.preventDefault();
    if (!hadithText.trim()) return;

    const payload = {
      date: activeDate,
      text: hadithText.trim(),
      narrator: hadithNarrator.trim(),
      reference: hadithReference.trim(),
      reflection: hadithReflection.trim(),
    };

    if (!user) {
      const mockHadith = {
        _id: editingHadithId || `guest-hadith-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingHadithId) {
        setHadiths((prev) => prev.map((h) => (h._id === editingHadithId ? mockHadith : h)));
        notifyGuestAction('Hadith', 'updated');
      } else {
        setHadiths((prev) => [mockHadith, ...prev]);
        notifyGuestAction('Hadith', 'saved');
      }
      setIsHadithModalOpen(false);
      setEditingHadithId(null);
      setHadithText('');
      setHadithNarrator('');
      setHadithReference('');
      setHadithReflection('');
      return;
    }

    try {
      if (editingHadithId) {
        const res = await api.put(`/islamic/hadith/${editingHadithId}`, payload);
        setIsHadithModalOpen(false);
        setEditingHadithId(null);
        if (res.data) {
          setHadiths((prev) =>
            prev.map((h) => (h._id === editingHadithId ? res.data : h))
          );
        }
        notifyUpdated('Hadith');
      } else {
        const res = await api.post('/islamic/hadith', payload);
        setIsHadithModalOpen(false);
        if (res.data) setHadiths((prev) => [res.data, ...prev]);
        notifyCreated('Hadith');
      }
      setHadithText('');
      setHadithNarrator('');
      setHadithReference('');
      setHadithReflection('');
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to save Hadith', err);
      notifyError(err, 'Failed to save Hadith');
    }
  };

  const handleDeleteHadith = async (hadithId) => {
    if (!hadithId) return;
    const confirmed = await confirmDelete('Hadith');
    if (!confirmed) return;

    setHadiths((prev) => prev.filter((h) => h._id !== hadithId));

    if (!user) {
      notifyGuestAction('Hadith', 'deleted');
      return;
    }

    try {
      await api.delete(`/islamic/hadith/${hadithId}`);
      notifyDeleted('Hadith');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete Hadith', err);
      notifyError(err, 'Failed to delete Hadith');
      fetchData(false);
    }
  };

  // --- Vows Handlers ---
  const openCreateVowModal = () => {
    setEditingVowId(null);
    setVowDescription('');
    setVowTargetDate('');
    setIsVowModalOpen(true);
  };

  const handleEditVow = (v) => {
    setEditingVowId(v._id);
    setVowDescription(v.title || v.description || '');
    setVowTargetDate(v.targetDate ? v.targetDate.split('T')[0] : '');
    setIsVowModalOpen(true);
  };

  const handleToggleVow = async (id, currentStatus) => {
    const newCompleted = !currentStatus;
    setVows((prev) =>
      prev.map((v) =>
        v._id === id
          ? {
              ...v,
              status: newCompleted ? 'Completed' : 'Pending',
              isCompleted: newCompleted,
            }
          : v
      )
    );

    if (!user) {
      notifyGuestAction('Vow', newCompleted ? 'fulfilled' : 'marked pending');
      return;
    }

    try {
      await api.put(`/islamic/vows/${id}`, {
        status: newCompleted ? 'Completed' : 'Pending',
        isCompleted: newCompleted,
      });
      showSuccessToast(
        newCompleted ? 'Vow fulfilled. Alhamdulillah' : 'Vow marked pending',
        'Vow Status'
      );
      fetchData(false);
    } catch (err) {
      console.error('Failed to toggle vow', err);
      notifyError(err, 'Failed to toggle vow');
      fetchData(false);
    }
  };

  const handleCreateVow = async (e) => {
    e.preventDefault();
    if (!vowDescription.trim()) return;

    const payload = {
      title: vowDescription.trim(),
      description: vowDescription.trim(),
      targetDate: vowTargetDate || undefined,
    };

    if (!user) {
      const mockVow = {
        _id: editingVowId || `guest-vow-${Date.now()}`,
        ...payload,
        status: 'Pending',
        isCompleted: false,
        createdAt: new Date().toISOString(),
      };
      if (editingVowId) {
        setVows((prev) => prev.map((v) => (v._id === editingVowId ? mockVow : v)));
        notifyGuestAction('Vow', 'updated');
      } else {
        setVows((prev) => [mockVow, ...prev]);
        notifyGuestAction('Vow', 'created');
      }
      setIsVowModalOpen(false);
      setEditingVowId(null);
      setVowDescription('');
      setVowTargetDate('');
      return;
    }

    try {
      if (editingVowId) {
        const res = await api.put(`/islamic/vows/${editingVowId}`, payload);
        setIsVowModalOpen(false);
        setEditingVowId(null);
        if (res.data) {
          setVows((prev) =>
            prev.map((v) => (v._id === editingVowId ? res.data : v))
          );
        }
        notifyUpdated('Vow');
      } else {
        const res = await api.post('/islamic/vows', payload);
        setIsVowModalOpen(false);
        if (res.data) setVows((prev) => [res.data, ...prev]);
        notifyCreated('Vow');
      }
      setVowDescription('');
      setVowTargetDate('');
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to create vow', err);
      notifyError(err, 'Failed to save vow');
    }
  };

  const handleDeleteVow = async (vowId) => {
    if (!vowId) return;
    const confirmed = await confirmDelete('Vow');
    if (!confirmed) return;

    setVows((prev) => prev.filter((v) => v._id !== vowId));

    if (!user) {
      notifyGuestAction('Vow', 'deleted');
      return;
    }

    try {
      await api.delete(`/islamic/vows/${vowId}`);
      notifyDeleted('Vow');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete vow', err);
      notifyError(err, 'Failed to delete vow');
      fetchData(false);
    }
  };

  // --- Quran Handlers ---
  const openCreateQuranModal = () => {
    setEditingQuranId(null);
    setQuranSurah('');
    setQuranPages('');
    setQuranAyats('');
    setIsQuranModalOpen(true);
  };

  const handleEditQuran = (q) => {
    setEditingQuranId(q._id);
    setQuranSurah(q.surahName || '');
    setQuranPages(q.pagesRead ?? '');
    setQuranAyats(q.ayatsRead ? q.ayatsRead.toString() : '');
    setIsQuranModalOpen(true);
  };

  const handleLogQuran = async (e) => {
    e.preventDefault();

    const payload = {
      date: activeDate,
      surahName: quranSurah.trim(),
      // Single verses are logged as ayat, without a page.
      pagesRead: Number(quranPages) || (quranAyats ? 0 : 1),
      ayatsRead: quranAyats ? Number(quranAyats) : undefined,
    };

    if (!user) {
      const mockQuran = {
        _id: editingQuranId || `guest-quran-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingQuranId) {
        setQuranLogs((prev) => prev.map((q) => (q._id === editingQuranId ? mockQuran : q)));
        notifyGuestAction('Quran reading', 'updated');
      } else {
        setQuranLogs((prev) => [mockQuran, ...prev]);
        notifyGuestAction('Quran reading', 'logged');
      }
      setIsQuranModalOpen(false);
      setEditingQuranId(null);
      setQuranSurah('');
      setQuranPages('');
      setQuranAyats('');
      return;
    }

    try {
      if (editingQuranId) {
        const res = await api.put(`/islamic/quran/${editingQuranId}`, payload);
        setIsQuranModalOpen(false);
        setEditingQuranId(null);
        if (res.data) {
          setQuranLogs((prev) =>
            prev.map((q) => (q._id === editingQuranId ? res.data : q))
          );
        }
        notifyUpdated('Quran reading');
      } else {
        const res = await api.post('/islamic/quran', payload);
        setIsQuranModalOpen(false);
        if (res.data) setQuranLogs((prev) => [res.data, ...prev]);
        notifyCreated('Quran reading');
      }
      setQuranSurah('');
      setQuranPages('');
      setQuranAyats('');
      notifyStreakUpdate();
      fetchData(false);
    } catch (err) {
      console.error('Failed to log Quran', err);
      notifyError(err, 'Failed to save Quran reading');
    }
  };

  const handleDeleteQuran = async (quranId) => {
    if (!quranId) return;
    const confirmed = await confirmDelete('Quran reading');
    if (!confirmed) return;

    setQuranLogs((prev) => prev.filter((q) => q._id !== quranId));

    if (!user) {
      notifyGuestAction('Quran reading', 'deleted');
      return;
    }

    try {
      await api.delete(`/islamic/quran/${quranId}`);
      notifyDeleted('Quran reading');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete Quran log', err);
      notifyError(err, 'Failed to delete Quran reading');
      fetchData(false);
    }
  };


  // Aggregated calculations
  const totalQadaOwed = qadaLogs.reduce((sum, q) => sum + (q.totalOwed || 0), 0);
  const totalQadaMadeUp = qadaLogs.reduce((sum, q) => sum + (q.totalCompleted || 0), 0);
  const totalQadaRemaining = Math.max(0, totalQadaOwed - totalQadaMadeUp);

  const completedSalahToday = salahLogs.filter(
    (l) => l.status && l.status !== 'missed' && l.status !== 'unlogged'
  ).length;

  const totalQuranPagesToday = quranLogs.reduce((sum, q) => sum + (Number(q.pagesRead) || 0), 0);
  const totalQuranAyatsToday = quranLogs.reduce((sum, q) => sum + (Number(q.ayatsRead) || 0), 0);

  const question = <PrayerLogPrompt onSaved={handlePrayerRecorded} />;
  if (loading) {
    return (
      <>
        {question}
        <LoadingScreen fullScreen={false} />
      </>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('deen.title', 'Your Deen today')}
        subtitle={[formatLongDate(activeDate, language), formatHijri(activeDate, language)].filter(Boolean).join(' · ')}
        actions={
          <button type="button" onClick={openCreateQuranModal} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('deen.logQuran', 'Log Quran')}
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Salah */}
        {question}
        <Tile tone="ink" title={t('today.salah', 'Salah')} link="/qada-matrix" linkLabel={t('deen.logSalah', 'Log salah')} className="sm:col-span-2">
          <div className="flex items-end gap-3">
            <Big className="text-[3rem]">{num(completedSalahToday)} / {num(5)}</Big>
            <Meta className="pb-1">{t('deen.prayedToday', 'prayed today')}</Meta>
          </div>
          <ul className="grid grid-cols-5 gap-2">
            {DAILY_PRAYERS.map((p) => {
              const status = salahLogs.find((l) => (l.prayerName || l.salah) === p)?.status || 'pending';
              const cfg = SALAH_LOOK[status] || SALAH_LOOK.pending;
              return (
                <li key={p} className="flex flex-col gap-1.5 min-w-0">
                  <span className="h-2.5 rounded-full" style={{ background: cfg.color }} aria-hidden="true" />
                  <span className="text-[13px] font-bold truncate">{t(`dashboard.salah${p}`, p)}</span>
                  <span className="text-xs text-[var(--tile-ink-muted)] truncate sr-only sm:not-sr-only">{t(cfg.key, cfg.fallback)}</span>
                </li>
              );
            })}
          </ul>
        </Tile>

        <PrayerTimesTile date={activeDate} className="sm:col-span-2" />

        {/* Quran */}
        <Tile tone="indigo" title={t('deen.quran', 'Quran')}>
          <div className="flex flex-col gap-1">
            <Big>{t('deen.pages', '{n} pages').replace('{n}', num(totalQuranPagesToday))}</Big>
            <Meta>
              {totalQuranAyatsToday > 0
                ? t('deen.ayatsSessions', '{a} ayats · {s} sessions').replace('{a}', num(totalQuranAyatsToday)).replace('{s}', num(quranLogs.length))
                : t(quranLogs.length === 1 ? 'deen.sessionToday' : 'deen.sessions', '{s} sessions today').replace('{s}', num(quranLogs.length))}
            </Meta>
          </div>
          <button type="button" onClick={openCreateQuranModal} className={`${pill.base} ${pill.surface} self-start mt-auto`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('deen.addReading', 'Add reading')}
          </button>
        </Tile>

        {/* Fasting */}
        <Tile tone="teal" title={t('today.fasting', 'Fasting')} link="/islamic-fasting" linkLabel={t('today.open', 'Open')}>
          <p className="font-heading text-xl font-bold leading-snug">
            {todayFast?.status === 'completed'
              ? t('deen.fastDone', 'Fast completed')
              : todayFast?.status === 'fasting'
              ? t('deen.fasting', 'Fasting today')
              : t('deen.notFasting', 'Not fasting today')}
          </p>
          <Meta className="mt-auto">{t(fastSummary.totalCompleted === 1 ? 'deen.fastKept' : 'deen.fastsKept', '{n} fasts kept in all').replace('{n}', num(fastSummary.totalCompleted))}</Meta>
        </Tile>

        {/* Adhkar */}
        <Tile title={t('deen.adhkar', 'Adhkar')}>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'morning', icon: Sun, done: adhkarLog.morningCompleted, label: t('deen.morning', 'Morning') },
              { id: 'evening', icon: Moon, done: adhkarLog.eveningCompleted, label: t('deen.evening', 'Evening') },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => handleToggleAdhkar(a.id)}
                aria-pressed={a.done}
                className={`min-h-20 rounded-[18px] p-3.5 flex flex-col items-start justify-between gap-2 text-start cursor-pointer transition-colors ${
                  a.done ? 'bg-[#0F7A6B] text-white' : 'bg-subtle text-primary hover:bg-[var(--tone-teal-bg)]'
                }`}
              >
                {a.done ? <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> : <a.icon className="w-5 h-5" aria-hidden="true" />}
                <span className="text-sm font-bold">{a.label}</span>
              </button>
            ))}
          </div>
          <Meta className="mt-auto">{t('deen.adhkarHint', 'Tap when you finish each set.')}</Meta>
        </Tile>

        {/* Qada */}
        <Tile tone="coral" title={t('subnav.qada', 'Qada')} link="/qada-matrix" linkLabel={t('today.open', 'Open')}>
          {totalQadaOwed > 0 ? (
            <>
              <div className="flex flex-col gap-1">
                <Big>{num(totalQadaRemaining)}</Big>
                <Meta>{t('deen.qadaLeft', 'prayers left to make up')}</Meta>
              </div>
              <Bar
                value={totalQadaMadeUp / totalQadaOwed}
                color="#D4562A"
                label={t('deen.qadaProgress', 'Qada progress')}
              />
              <Meta>{t('deen.qadaMadeUp', '{n} made up so far').replace('{n}', num(totalQadaMadeUp))}</Meta>
            </>
          ) : (
            <>
              <p className="font-heading text-xl font-bold leading-snug">{t('deen.qadaNone', 'No missed prayers recorded')}</p>
              <Meta className="mt-auto">{t('deen.qadaSetup', 'Use the calculator on the Qada page to add past prayers.')}</Meta>
            </>
          )}
        </Tile>

        {/* Tasbih counter keeps its own card */}
        <div className="sm:col-span-2 min-w-0 flex flex-col [&>*]:flex-1">
          <AdhkarCounter />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 2: 3-IN-A-ROW SPIRITUAL PRACTICE HUB                             */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        {/* 1. Quran Reading Goal Card */}
        <Card
          hover
          title={t('islamic.quranProgress', 'Quran Reading Goal')}
          subtitle={t('islamic.quranProgressSubtitle', 'What you read today')}
          icon={BookOpen}
          badge={
            <Badge variant="purple" size="xs">
              {totalQuranPagesToday} {totalQuranPagesToday === 1 ? 'page' : 'pages'}
            </Badge>
          }
          action={
            <Button variant="secondary" size="xs" className="bg-subtle" onClick={openCreateQuranModal}>
              + {t('common.add', 'Add')}
            </Button>
          }
        >
          {quranLogs.length === 0 ? (
            <div className="py-4 md:py-8 text-center flex flex-col items-center justify-center md:min-h-[190px]">
              <div className="w-12 h-12 rounded-[22px] bg-purple-500/10 text-purple-400 flex items-center justify-center mb-2.5">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="text-xs text-secondary font-medium">
                No Quran reading logged for this date.
              </p>
              <Button
                variant="ghost"
                size="xs"
                className="mt-2.5 text-accent"
                onClick={openCreateQuranModal}
              >
                Log reading
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 md:min-h-[190px]">
              {quranLogs.map((q) => (
                <div
                  key={q._id}
                  className="p-3 rounded-2xl bg-subtle flex items-center justify-between gap-2.5 hover:border-theme-strong transition-all"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-bold text-primary block break-words">
                      {q.surahName ? `Surah ${q.surahName}` : 'Quran reading'}
                    </span>
                    <span className="text-[13px] text-secondary block truncate mt-0.5">
                      {[
                        q.pagesRead > 0 && `${q.pagesRead} ${q.pagesRead === 1 ? 'page' : 'pages'}`,
                        q.ayatsRead > 0 && `${q.ayatsRead} ${Number(q.ayatsRead) === 1 ? 'ayah' : 'ayats'}`,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {q.pagesRead > 0 && (
                      <Badge variant="purple" size="xs">
                        {q.pagesRead} {q.pagesRead === 1 ? 'page' : 'pages'}
                      </Badge>
                    )}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleEditQuran(q)}
                        className="icon-btn"
                        title="Edit Quran Log"
                        aria-label="Edit Quran Log"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuran(q._id)}
                        className="icon-btn icon-btn-danger"
                        title="Delete Quran Log"
                        aria-label="Delete Quran Log"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 2. Hadith Study & Reflections Card */}
        <Card
          hover
          title={t('islamic.hadithReflections', 'Hadith Study & Reflections')}
          subtitle={t('islamic.hadithReflectionsSubtitle', 'Hadith you have saved')}
          icon={Quote}
          badge={
            <Badge variant="primary" size="xs">
              {hadiths.length} recorded
            </Badge>
          }
          action={
            <Button variant="secondary" size="xs" className="bg-subtle" onClick={openCreateHadithModal}>
              + {t('common.add', 'Add')}
            </Button>
          }
        >
          {hadiths.length === 0 ? (
            <div className="py-4 md:py-8 text-center flex flex-col items-center justify-center md:min-h-[190px]">
              <div className="w-12 h-12 rounded-[22px] bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-2.5">
                <Quote className="w-6 h-6" />
              </div>
              <p className="text-xs text-secondary font-medium">
                {t('islamic.noHadithRecorded', 'No hadith saved yet')}
              </p>
              <Button
                variant="ghost"
                size="xs"
                className="mt-2.5 text-accent"
                onClick={openCreateHadithModal}
              >
                + {t('islamic.logFirstHadith', 'Add a hadith')}
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 md:min-h-[190px]">
              {hadiths.map((h) => (
                <div
                  key={h._id}
                  className="p-3 rounded-2xl bg-subtle flex flex-col justify-between space-y-2 hover:border-theme-strong transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      {h.narrator ? (
                        <span className="text-xs font-bold text-accent truncate">
                          {h.narrator}
                        </span>
                      ) : (
                        <span />
                      )}
                      {h.reference && (
                        <Badge variant="neutral" size="xs">
                          {h.reference}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-primary font-medium italic line-clamp-2">
                      "{h.text}"
                    </p>
                    {h.reflection && (
                      <p className="text-[13px] text-secondary mt-1 bg-surface p-1.5 rounded-xl border border-theme/60 line-clamp-1">
                        {h.reflection}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-theme/40">
                    <button
                      type="button"
                      onClick={() => handleEditHadith(h)}
                      className="icon-btn"
                      title={t('common.edit', 'Edit')}
                      aria-label={t('common.edit', 'Edit')}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHadith(h._id)}
                      className="icon-btn icon-btn-danger"
                      title={t('common.delete', 'Delete')}
                      aria-label={t('common.delete', 'Delete')}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 3. Spiritual Vows & Commitments Card (Nazr) */}
        <Card
          hover
          title={t('islamic.spiritualVows', 'Spiritual Vows & Commitments')}
          subtitle={t('islamic.spiritualVowsSubtitle', 'Promises you have made')}
          icon={ShieldCheck}
          badge={
            <Badge variant="amber" size="xs">
              {vows.filter((v) => v.status !== 'Completed' && !v.isCompleted).length} active
            </Badge>
          }
          action={
            <Button variant="secondary" size="xs" className="bg-subtle" onClick={openCreateVowModal}>
              + {t('common.add', 'Add')}
            </Button>
          }
        >
          {vows.length === 0 ? (
            <div className="py-4 md:py-8 text-center flex flex-col items-center justify-center md:min-h-[190px]">
              <div className="w-12 h-12 rounded-[22px] bg-amber-500/10 text-amber-400 flex items-center justify-center mb-2.5">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <p className="text-xs text-secondary font-medium">
                {t('islamic.noVowsRecorded', 'No vows yet')}
              </p>
              <Button
                variant="ghost"
                size="xs"
                className="mt-2.5 text-accent"
                onClick={openCreateVowModal}
              >
                + {t('islamic.createVow', 'Add vow')}
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 md:min-h-[190px]">
              {vows.map((v) => (
                <div
                  key={v._id}
                  className="p-3 rounded-2xl bg-subtle flex items-center justify-between gap-2.5 hover:border-theme-strong transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={v.status === 'Completed' || v.isCompleted}
                      onChange={() => handleToggleVow(v._id, v.status === 'Completed' || v.isCompleted)}
                      className="w-5 h-5 accent-emerald-500 rounded cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        className={`text-sm font-bold block break-words ${
                          v.status === 'Completed' || v.isCompleted
                            ? 'line-through text-muted'
                            : 'text-primary'
                        }`}
                      >
                        {v.title || v.description}
                      </span>
                      {v.targetDate && (
                        <span className="text-xs text-secondary block truncate mt-0.5">
                          {t('common.target', 'Target')}: {formatDisplayDate(v.targetDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditVow(v)}
                      className="icon-btn"
                      title={t('common.edit', 'Edit')}
                      aria-label={t('common.edit', 'Edit')}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVow(v._id)}
                      className="icon-btn icon-btn-danger"
                      title={t('common.delete', 'Delete')}
                      aria-label={t('common.delete', 'Delete')}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ========================================================================= */}
      {/* MODALS SECTION                                                           */}
      {/* ========================================================================= */}

      {/* Hadith Modal */}
      <Modal
        isOpen={isHadithModalOpen}
        onClose={() => setIsHadithModalOpen(false)}
        title={editingHadithId ? t('islamic.editHadith', 'Edit Hadith & Reflection') : t('islamic.logHadith', 'Log Hadith & Reflection')}
        subtitle={editingHadithId ? t('islamic.editHadithSubtitle', 'Change the text or your notes') : t('islamic.logHadithSubtitle', 'Save a hadith you want to remember')}
      >
        <form onSubmit={handleCreateHadith} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('islamic.hadithText', 'Hadith Text')}
            </label>
            <textarea
              rows={3}
              required
              placeholder="e.g. 'Actions are by intentions, and every person will get what he intended...'"
              value={hadithText}
              onChange={(e) => setHadithText(e.target.value)}
              className="textarea-base"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-secondary mb-1.5">
                {t('islamic.narrator', 'Narrator (Optional)')}
              </label>
              <input
                type="text"
                placeholder="e.g. Umar ibn Al-Khattab (RA)"
                value={hadithNarrator}
                onChange={(e) => setHadithNarrator(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-secondary mb-1.5">
                {t('islamic.bookReference', 'Book / Reference (Optional)')}
              </label>
              <input
                type="text"
                placeholder="e.g. Sahih Al-Bukhari #1"
                value={hadithReference}
                onChange={(e) => setHadithReference(e.target.value)}
                className="input-base"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('islamic.personalReflection', 'Your notes')}
            </label>
            <textarea
              rows={2}
              placeholder="What do you want to remember from it?"
              value={hadithReflection}
              onChange={(e) => setHadithReflection(e.target.value)}
              className="textarea-base"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-subtle">
            <Button variant="secondary" onClick={() => setIsHadithModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" variant="primary">
              {t('islamic.saveHadith', 'Save Hadith')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Vow Modal */}
      <Modal
        isOpen={isVowModalOpen}
        onClose={() => setIsVowModalOpen(false)}
        title={t('islamic.recordVow', 'Add a vow')}
        subtitle={t('islamic.vowSubtitle', 'Something you have promised to do')}
      >
        <form onSubmit={handleCreateVow} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('islamic.vowDesc', 'Your vow')}
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Read Surah Al-Kahf every Friday"
              value={vowDescription}
              onChange={(e) => setVowDescription(e.target.value)}
              className="input-base"
            />
          </div>

          <DateInput
            label={t('islamic.vowTargetDate', 'Finish by')}
            value={vowTargetDate}
            onChange={setVowTargetDate}
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-subtle">
            <Button variant="secondary" onClick={() => setIsVowModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" variant="primary">
              {editingVowId ? t('islamic.updateVow', 'Update Vow') : t('islamic.saveVow', 'Save Vow')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quran Modal */}
      <Modal
        isOpen={isQuranModalOpen}
        onClose={() => setIsQuranModalOpen(false)}
        title={editingQuranId ? t('islamic.editQuran', 'Edit reading') : t('islamic.logQuran', 'Log Quran reading')}
        subtitle={
          editingQuranId
            ? t('islamic.editQuranSubtitle', 'Change the pages or surah')
            : `${t('islamic.logQuranSubtitle', 'For')} ${formatDisplayDate(activeDate)}`
        }
      >
        <form onSubmit={handleLogQuran} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('islamic.surahName', 'Surah Name (Optional)')}
            </label>
            <input
              type="text"
              placeholder="e.g. Al-Baqarah, Yaseen, Al-Mulk"
              value={quranSurah}
              onChange={(e) => setQuranSurah(e.target.value)}
              className="input-base"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-secondary mb-1.5">
                {t('islamic.pagesRead', 'Pages Read')}
              </label>
              <input
                type="number"
                min={quranAyats ? '0' : '0.5'}
                step="0.5"
                required
                value={quranPages}
                onChange={(e) => setQuranPages(e.target.value)}
                placeholder="e.g. 5"
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-secondary mb-1.5">
                {t('islamic.ayatsRead', 'Ayats Read (Optional)')}
              </label>
              <input
                type="number"
                placeholder="e.g. 50"
                value={quranAyats}
                onChange={(e) => setQuranAyats(e.target.value)}
                className="input-base"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-subtle">
            <Button variant="secondary" onClick={() => setIsQuranModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" variant="primary">
              {editingQuranId
                ? t('islamic.updateRecitation', 'Update')
                : t('islamic.saveRecitation', 'Save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default IslamicTracker;
