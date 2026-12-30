import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { Card } from '../components/Card';
import { LogList, LogRow, LogText } from '../components/Log';
import { ShowMore } from '../components/ShowMore';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Field, NumberField } from '../components/FormKit';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { hadithLabel, surahLabel } from '../utils/verses';
import { getFormattedDate } from '../utils/dateHelpers';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { PrayerLogPrompt } from '../components/PrayerLogPrompt';
import { PrayerTimesTile } from '../components/PrayerTimesTile';
import { AdhkarCounter } from '../components/AdhkarCounter';
import { SalahTile } from '../components/SalahTile';
import { VowsCard } from '../components/VowsCard';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatHijri, formatLongDate, formatNumber } from '../utils/hijri';
import {
  CheckCircle2,
  BookOpen,
  Plus,
  Sun,
  Moon,
  Quote,
} from 'lucide-react';

// The start of a long text, to name it in a question.
const excerpt = (text = '') => (text.length > 90 ? `${text.slice(0, 90).trim()}…` : text);

export const IslamicTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();
  const userId = user?._id || user?.id || null;


  const [salahLogs, setSalahLogs] = useState(() => getLocalCache(`/islamic/salah?date=${activeDate}`)?.data || []);
  const [qadaLogs, setQadaLogs] = useState(() => getLocalCache('/islamic/qada')?.data || []);
  const [hadithCount, setHadithCount] = useState(3);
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

  // The countdown notification's button opens here.
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash !== '#adhkar' || loading) return undefined;
    const id = window.setTimeout(() => document.getElementById('adhkar')?.scrollIntoView({ block: 'start' }), 100);
    return () => window.clearTimeout(id);
  }, [hash, key, loading]);

  // Modals State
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

  const [loadError, setLoadError] = useState(false);
  const fetchData = useCallback(async (showLoading = true) => {
    const hasCache = getLocalCache(`/islamic/salah?date=${activeDate}`);
    if (showLoading && !hasCache) setLoading(true);

    try {
      const [
        salahRes,
        qadaRes,
        hadithRes,
        quranRes,
        adhkarRes,
        fastRes,
        fastSummaryRes,
      ] = await Promise.all([
        api.get(`/islamic/salah?date=${activeDate}`),
        api.get('/islamic/qada'),
        api.get('/islamic/hadith'),
        api.get(`/islamic/quran?date=${activeDate}`),
        api.get(`/islamic/adhkar?date=${activeDate}`),
        api.get(`/islamic/fasts?date=${activeDate}`).catch(() => ({ data: [] })),
        api.get('/islamic/fasts/summary').catch(() => ({ data: null })),
      ]);

      setLocalCache(`/islamic/salah?date=${activeDate}`, salahRes.data || []);
      setLocalCache('/islamic/qada', qadaRes.data || []);
      setLocalCache('/islamic/hadith', hadithRes.data || []);
      setLocalCache(`/islamic/quran?date=${activeDate}`, quranRes.data || []);
      setLocalCache(`/islamic/adhkar?date=${activeDate}`, adhkarRes.data || { morningCompleted: false, eveningCompleted: false });
      if (fastRes.data) setLocalCache(`/islamic/fasts?date=${activeDate}`, fastRes.data);
      if (fastSummaryRes.data) setLocalCache('/islamic/fasts/summary', fastSummaryRes.data);

      setSalahLogs(salahRes.data || []);
      setLoadError(false);
      setQadaLogs(qadaRes.data || []);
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
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  }, [activeDate]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);
  useSyncRefresh(() => fetchData(false), activeDate);

  // A prayer marked missed, or no longer missed, changes what is owed.
  const refreshQada = async () => {
    try {
      const { data } = await api.get('/islamic/qada');
      setLocalCache('/islamic/qada', data || []);
      setQadaLogs(data || []);
    } catch (err) {
      console.error('Failed to refresh qada', err);
    }
  };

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
      notifyGuestAction();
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

  // Finishing the morning or evening set in the counter ticks it off for that day.
  const handleFinishAdhkar = (set, date) => {
    if (date !== activeDate) return;
    if (set === 'morning' && !adhkarLog.morningCompleted) handleToggleAdhkar('morning');
    if (set === 'evening' && !adhkarLog.eveningCompleted) handleToggleAdhkar('evening');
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
    setHadithReference(hadithLabel(h.reference || '', language, t));
    setHadithReflection(h.reflection || '');
    setIsHadithModalOpen(true);
  };

  const handleCreateHadith = async () => {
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
        notifyGuestAction();
      } else {
        setHadiths((prev) => [mockHadith, ...prev]);
        notifyGuestAction();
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
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDeleteHadith = async (hadithId) => {
    const confirmed = await confirmDelete('hadith', excerpt(hadiths.find((h) => h._id === hadithId)?.text));
    if (!confirmed) return;

    setHadiths((prev) => prev.filter((h) => h._id !== hadithId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/islamic/hadith/${hadithId}`);
      notifyDeleted('Hadith');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete Hadith', err);
      notifyError(err, t('toast.deleteFailed'));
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
    setQuranSurah(surahLabel(q.surahName || '', language));
    setQuranPages(q.pagesRead ?? '');
    setQuranAyats(q.ayatsRead ? q.ayatsRead.toString() : '');
    setIsQuranModalOpen(true);
  };

  const handleLogQuran = async () => {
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
        notifyGuestAction();
      } else {
        setQuranLogs((prev) => [mockQuran, ...prev]);
        notifyGuestAction();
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
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDeleteQuran = async (quranId) => {
    const confirmed = await confirmDelete('quran', surahLabel(quranLogs.find((q) => q._id === quranId)?.surahName || '', language));
    if (!confirmed) return;

    setQuranLogs((prev) => prev.filter((q) => q._id !== quranId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/islamic/quran/${quranId}`);
      notifyDeleted('Quran reading');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete Quran log', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };


  // Aggregated calculations
  const totalQadaOwed = qadaLogs.reduce((sum, q) => sum + (q.totalOwed || 0), 0);
  const totalQadaMadeUp = qadaLogs.reduce((sum, q) => sum + (q.totalCompleted || 0), 0);
  const totalQadaRemaining = Math.max(0, totalQadaOwed - totalQadaMadeUp);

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

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {question}
        <SalahTile date={activeDate} logs={salahLogs} setLogs={setSalahLogs} onSaved={refreshQada} onFailed={() => fetchData(false)} className="sm:col-span-2 lg:col-span-4" />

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
        <Tile id="adhkar" title={t('deen.adhkar', 'Adhkar')} className="lg:col-span-2">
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
        <Tile tone="coral" title={t('subnav.qada', 'Qada')} link="/qada-matrix" linkLabel={t('today.open', 'Open')} className="lg:col-span-2">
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
      </div>

      {/* Tasbih beside Quran and hadith, vows below */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        <div className="md:row-span-2 min-w-0 flex flex-col [&>*]:flex-1">
          <AdhkarCounter key={userId || 'guest'} userId={userId} onFinish={handleFinishAdhkar} />
        </div>

        {/* 1. Quran Reading Goal Card */}
        <Card
          hover
          title={t('islamic.quranProgress', 'Quran Reading Goal')}
          subtitle={t('islamic.quranProgressSubtitle', 'What you read today')}
          icon={BookOpen}
          badge={
            <Badge variant="purple" size="xs">
              {t(totalQuranPagesToday === 1 ? 'logs.page' : 'logs.pages').replace('{n}', num(totalQuranPagesToday))}
            </Badge>
          }
        >
          {quranLogs.length === 0 ? (
            <div className="py-4 md:py-8 text-center flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-[22px] bg-purple-500/10 text-purple-400 flex items-center justify-center mb-2.5">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="text-xs text-secondary font-medium">
                {t('logs.noReading')}
              </p>
            </div>
          ) : (
            <LogList inCard>
              {quranLogs.map((q) => (
                <LogRow
                  key={q._id}
                  icon={BookOpen}
                  tone="indigo"
                  title={q.surahName ? t('logs.surah').replace('{name}', surahLabel(q.surahName, language)) : t('logs.reading')}
                  meta={[
                    q.pagesRead > 0 && t(Number(q.pagesRead) === 1 ? 'logs.page' : 'logs.pages').replace('{n}', num(q.pagesRead)),
                    q.ayatsRead > 0 && t(Number(q.ayatsRead) === 1 ? 'logs.ayah' : 'logs.ayat').replace('{n}', num(q.ayatsRead)),
                  ]}
                  onEdit={() => handleEditQuran(q)}
                  onDelete={() => handleDeleteQuran(q._id)}
                />
              ))}
            </LogList>
          )}
        </Card>

        {/* 2. Hadith Study & Reflections Card */}
        <Card
          hover
          title={t('islamic.hadithReflections', 'Hadith Study & Reflections')}
          subtitle={t('islamic.hadithReflectionsSubtitle', 'Hadith you have saved')}
          icon={Quote}
          badge={
            hadiths.length > 0 && (
              <Badge variant="primary" size="xs">
                {num(hadiths.length)}
              </Badge>
            )
          }
          action={
            <Button variant="secondary" size="xs" className="bg-subtle" onClick={openCreateHadithModal}>
              + {t('common.add', 'Add')}
            </Button>
          }
        >
          {hadiths.length === 0 ? (
            <div className="py-4 md:py-8 text-center flex flex-col items-center justify-center">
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
            <>
              <LogList inCard>
                {hadiths.slice(0, hadithCount).map((h) => (
                  <LogRow
                    key={h._id}
                    reading
                    title={(h.reference && hadithLabel(h.reference, language, t)) || h.narrator || t('islamic.hadithText')}
                    meta={[h.reference && h.narrator]}
                    onEdit={() => handleEditHadith(h)}
                    onDelete={() => handleDeleteHadith(h._id)}
                  >
                    <LogText className="text-sm text-primary leading-relaxed">{h.text}</LogText>
                    {h.reflection && (
                      <div className="mt-1 ps-3 border-s-2 border-[var(--color-accent)]">
                        <LogText className="text-[13px] text-secondary">{h.reflection}</LogText>
                      </div>
                    )}
                  </LogRow>
                ))}
              </LogList>
              <ShowMore total={hadiths.length} visible={hadithCount} onMore={() => setHadithCount((n) => n + 5)} />
            </>
          )}
        </Card>

        <VowsCard className="md:col-span-2" />
      </div>

      {/* ========================================================================= */}
      {/* MODALS SECTION                                                           */}
      {/* ========================================================================= */}

      {/* Hadith Modal */}
      <Modal
        isOpen={isHadithModalOpen}
        onClose={() => setIsHadithModalOpen(false)}
        title={editingHadithId ? t('islamic.editHadith') : t('islamic.logHadith')}
        subtitle={editingHadithId ? undefined : t('islamic.logHadithSubtitle')}
        icon={Quote}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={handleCreateHadith}>
          <Field label={t('islamic.hadithText')}>
            <textarea rows={4} required placeholder={t('form.hadithPlaceholder')} value={hadithText} onChange={(e) => setHadithText(e.target.value)} className="textarea-base" data-autofocus />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <Field label={t('islamic.narrator')} optional>
              <input type="text" placeholder={t('form.narratorPlaceholder')} value={hadithNarrator} onChange={(e) => setHadithNarrator(e.target.value)} className="input-base" />
            </Field>
            <Field label={t('islamic.bookReference')} optional>
              <input type="text" placeholder={t('form.referencePlaceholder')} value={hadithReference} onChange={(e) => setHadithReference(e.target.value)} className="input-base" />
            </Field>
          </div>
          <Field label={t('islamic.personalReflection')} optional>
            <textarea rows={3} placeholder={t('form.reflectionPlaceholder')} value={hadithReflection} onChange={(e) => setHadithReflection(e.target.value)} className="textarea-base" />
          </Field>
          <ModalFooter submitLabel={editingHadithId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* Quran Modal */}
      <Modal
        isOpen={isQuranModalOpen}
        onClose={() => setIsQuranModalOpen(false)}
        title={editingQuranId ? t('islamic.editQuran') : t('islamic.logQuran')}
        subtitle={formatLongDate(activeDate, language)}
        icon={BookOpen}
        tone="teal"
        size="sm"
      >
        <ModalForm onSubmit={handleLogQuran}>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={t('islamic.pagesRead')} stepBy={1} step="0.5" value={quranPages} onChange={setQuranPages} inputClassName="!text-lg !font-extrabold" placeholder="0" data-autofocus />
            <NumberField label={t('islamic.ayatsRead')} stepBy={1} step="1" inputMode="numeric" value={quranAyats} onChange={setQuranAyats} inputClassName="!text-lg !font-extrabold" placeholder="0" />
          </div>
          <Field label={t('islamic.surahName')} optional>
            <input type="text" placeholder={t('form.surahPlaceholder')} value={quranSurah} onChange={(e) => setQuranSurah(e.target.value)} className="input-base" />
          </Field>
          <ModalFooter submitLabel={editingQuranId ? t('settings.saveChanges') : undefined} disabled={!(Number(quranPages) > 0 || Number(quranAyats) > 0)} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default IslamicTracker;
