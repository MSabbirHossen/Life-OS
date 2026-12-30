import React, { useState, useEffect, useRef } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { LogHeader, LogList, LogRow, LogText } from '../components/Log';
import { MOODS } from '../config/moods';
import { EmptyState } from '../components/EmptyState';
import { ShowMore } from '../components/ShowMore';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { JournalEntryModal } from '../components/JournalEntryModal';
import { EntryInk } from '../components/InkPreview';
import { Choices } from '../components/FormKit';
import { AREAS, answersByArea, areaOf, lastPlan, otherQuestion } from '../utils/journalQuestions';
import {
  BookOpen,
  Plus,
  RefreshCw,
  Signature,
} from 'lucide-react';

// The day of the month, standing where other logs have an icon.
const DateLead = ({ date }) => {
  const { language } = useLanguage();
  return (
    <span className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] text-base font-extrabold" aria-hidden="true">
      {formatNumber(Number(date.slice(8, 10)), language)}
    </span>
  );
};

export const Journal = ({ selectedDate }) => {
  const { t, language, num, name } = useLanguage();
  const { user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [visibleCount, setVisibleCount] = useState(10);
  const [loading, setLoading] = useState(true);

  const [prompt, setPrompt] = useState(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);

  const [writing, setWriting] = useState(null); // What the form opens with.

  const [area, setArea] = useState(null); // The area the questions come from, null for any.
  const promptRequest = useRef(0);

  // The question of the day, or another one, from `from` when an area is chosen.
  const fetchPrompt = async ({ another = false, from = null } = {}) => {
    const request = (promptRequest.current += 1);
    setArea(from);
    setLoadingPrompt(true);
    let next;
    try {
      const { data } = another
        ? await api.get('/journal-questions/random', { params: { ...(from ? { area: from } : { every: 'day' }), not: prompt?.id } })
        : await api.get('/journal-questions/today', { params: { date: selectedDate || getFormattedDate() } });
      next = { id: data.id, question: data.en };
    } catch (err) {
      // Offline, or a server without these questions: the page has them too.
      console.error('Failed to fetch journal question', err);
      next = { question: otherQuestion(prompt?.question, from) };
    }
    if (request !== promptRequest.current) return;
    setPrompt(next);
    setLoadingPrompt(false);
  };

  // Fetch Journal Entries
  const [loadError, setLoadError] = useState(false);

  const fetchEntries = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.get('/journal');
      setEntries(res.data || []);
      setLoadError(false);
    } catch (err) {
      console.error('Failed to fetch journal entries', err);
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntries();
    fetchPrompt();
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps
  useSyncRefresh(() => fetchEntries(false));

  // A day has one entry: writing again continues it. Until the entries are here
  // the form looks for it itself.
  const write = (start = 'text', inkQuestion) => {
    const date = selectedDate || getFormattedDate();
    const entry = entries.find((e) => e.date === date) || (loading || loadError ? undefined : null);
    setWriting({ date, entry, question: prompt?.question, start, inkQuestion });
  };
  const edit = (entry) => setWriting({ date: entry.date, entry, question: prompt?.question, start: 'text' });

  const handleSaved = (saved) => {
    if (user) fetchEntries();
    else setEntries((prev) => (prev.some((e) => e._id === saved._id) ? prev.map((e) => (e._id === saved._id ? saved : e)) : [saved, ...prev]));
  };

  const handleDelete = async (targetId) => {
    const entry = entries.find((item) => item._id === targetId);
    const isConfirmed = await confirmDelete('journal', formatDisplayDate(entry?.date));
    if (!isConfirmed) return;

    setEntries((prev) => prev.filter((item) => item._id !== targetId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/journal/${targetId}`);
      notifyDeleted('Journal entry');
      fetchEntries();
    } catch (err) {
      console.error('Failed to delete entry', err);
      notifyError(err, t('toast.deleteFailed'));
    }
  };

  // Numbers for the top tiles.
  const activeDate = selectedDate || getFormattedDate();
  const isToday = activeDate === getFormattedDate();
  const entryDates = new Set(entries.map((e) => e.date));
  const writtenToday = entryDates.has(activeDate);
  const entriesThisMonth = entries.filter((e) => (e.date || '').slice(0, 7) === activeDate.slice(0, 7)).length;

  // Days in a row with an entry, ending on the selected day (or the day
  // before, so the streak still shows before tonight's entry).
  const writingStreak = (() => {
    const day = new Date(`${activeDate}T12:00:00`);
    const key = (d) => getFormattedDate(d);
    if (!entryDates.has(key(day))) day.setDate(day.getDate() - 1);
    let n = 0;
    while (entryDates.has(key(day))) {
      n += 1;
      day.setDate(day.getDate() - 1);
    }
    return n;
  })();

  const topMood = (() => {
    const counts = {};
    [...entries]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 30)
      .forEach((e) => (e.moods || []).forEach((m) => {
        const label = typeof m === 'string' ? m : m?.label;
        if (label) counts[label] = (counts[label] || 0) + 1;
      }));
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!best) return null;
    return MOODS.find((o) => o.value === best[0]) || { value: best[0], emoji: '📝' };
  })();

  const answers = answersByArea(entries, activeDate);
  const plan = lastPlan(entries, activeDate);
  const areaName = (id) => {
    const text = name(id) || '';
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const inkLabel = (date) => t('journal.ink.label').replace('{date}', formatLongDate(date, language));

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('journal.title', 'Journal')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <>
            <button
              type="button"
              onClick={() => write('ink')}
              className={`${pill.base} ${pill.surface} rounded-full max-md:hidden`}
            >
              <Signature className="w-4 h-4" aria-hidden="true" />
              {t('journal.ink.write')}
            </button>
            <button type="button" onClick={() => write()} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.newEntry', 'New entry')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchEntries()} />}

      {plan && (
        <Tile tone="teal" title={t('journal.plan')}>
          <LogText className="text-lg font-semibold leading-snug">{plan.notesForTomorrow}</LogText>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Meta>{formatLongDate(plan.date, language)}</Meta>
            <button type="button" onClick={() => write()} className={`${pill.base} ${pill.surface}`}>
              {t('journal.planWrite')}
            </button>
          </div>
        </Tile>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Prompt of the day */}
        <Tile tone="indigo" title={t('journal.prompt', 'Today’s prompt')} className="col-span-2 lg:row-span-2">
          {prompt && <Meta className="font-semibold">{areaName(areaOf(prompt.question))}</Meta>}
          <p className="font-heading text-2xl sm:text-[1.75rem] font-bold leading-snug tracking-tight text-wrap-balance">
            “{name(prompt?.question) || t('today.fallbackPrompt', 'What is one intentional choice you made today that your future self will thank you for?')}”
          </p>
          <div className="flex flex-wrap gap-2 mt-auto">
            <button type="button" onClick={() => write('question')} className={`${pill.base} ${pill.primary}`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.answer', 'Answer it')}
            </button>
            {prompt?.question && (
              <button type="button" onClick={() => write('ink', prompt.question)} className={`${pill.base} ${pill.surface}`}>
                <Signature className="w-4 h-4" aria-hidden="true" />
                {t('journal.ink.answer')}
              </button>
            )}
            <button type="button" onClick={() => fetchPrompt({ another: true, from: area })} disabled={loadingPrompt} className={`${pill.base} ${pill.surface} disabled:opacity-60`}>
              <RefreshCw className={`w-4 h-4 ${loadingPrompt ? 'animate-spin' : ''}`} aria-hidden="true" />
              {t('journal.another', 'Another prompt')}
            </button>
          </div>
        </Tile>

        {/* Areas of life */}
        <Tile title={t('journal.areas')} className="col-span-2 lg:col-span-4 lg:order-last">
          <Choices
            value={area}
            onChange={(id) => fetchPrompt(id === area ? {} : { another: true, from: id })}
            options={AREAS.map((id) => ({ value: id, label: `${areaName(id)} (${num(answers[id])})` }))}
            hint={t('journal.areasHint')}
          />
        </Tile>

        {/* Written today? */}
        <Tile tone={writtenToday ? 'teal' : 'plain'} title={isToday ? t('journal.today', 'Today') : formatLongDate(activeDate, language, { day: 'numeric', month: 'short' })}>
          <p className="font-heading text-xl font-bold leading-snug">
            {writtenToday ? t('journal.written', 'Entry written') : t('journal.notYet', 'Nothing written yet')}
          </p>
          {writtenToday ? (
            <Meta className="mt-auto">{t('journal.writtenHint', 'You can edit it below.')}</Meta>
          ) : (
            <button type="button" onClick={() => write()} className={`${pill.base} ${pill.surface} self-start mt-auto`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.write', 'Write')}
            </button>
          )}
        </Tile>

        {/* Writing streak */}
        <Tile tone="coral" title={t('journal.streak', 'Writing streak')}>
          <Big>{t(writingStreak === 1 ? 'today.day' : 'today.days', '{n} days').replace('{n}', num(writingStreak))}</Big>
          <Meta className="mt-auto">{t('journal.streakHint', 'Days in a row with an entry')}</Meta>
        </Tile>

        {/* Entries */}
        <Tile title={t('journal.entries', 'Entries')}>
          <Big>{num(entries.length)}</Big>
          <Meta className="mt-auto text-muted">{t('journal.thisMonth', '{n} this month').replace('{n}', num(entriesThisMonth))}</Meta>
        </Tile>

        {/* Most common mood */}
        <Tile title={t('journal.mood', 'Usual mood')}>
          {topMood ? (
            <>
              <span className="text-[2.5rem] leading-none" aria-hidden="true">{topMood.emoji}</span>
              <Meta className="mt-auto text-muted">
                {t(`journal.moods.${topMood.value}`, topMood.value)} · {t('journal.moodHint', 'in your last 30 entries')}
              </Meta>
            </>
          ) : (
            <Meta className="mt-auto text-muted">{t('journal.noMood', 'Pick moods when you write to see this.')}</Meta>
          )}
        </Tile>
      </div>

      {/* Entries Section */}
      <div className="space-y-4">
        <LogHeader title={t('reflection.journalEntries')} count={entries.length} />

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={t('reflection.noEntries')}
            description={t('reflection.noEntriesDesc')}
            actionText={t('reflection.createFirstEntry')}
            onAction={() => write()}
          />
        ) : (
          <LogList>
            {entries.slice(0, visibleCount).map((entry) => (
              <LogRow
                key={entry._id}
                reading
                lead={<DateLead date={entry.date} />}
                title={formatLongDate(entry.date, language, { weekday: 'long' })}
                meta={[
                  formatLongDate(entry.date, language, { month: 'long', year: 'numeric' }),
                  ...(entry.moods || []).map((m) => [MOODS.find((mood) => mood.value === m)?.emoji, t(`journal.moods.${m}`, m)].filter(Boolean).join(' ')),
                  ...(entry.autoTags || []).map(name),
                ]}
                onEdit={() => edit(entry)}
                onDelete={() => handleDelete(entry._id)}
              >
                <LogText className="mt-1 text-[15px] text-primary leading-relaxed">{entry.summary}</LogText>
                {entry.hasInk && <EntryInk entry={entry} label={inkLabel(entry.date)} />}
                {entry.promptQuestion && entry.promptAnswer && (
                  <div className="mt-1 ps-3 border-s-2 border-[var(--color-accent)]">
                    <p dir="auto" className="text-[13px] font-semibold text-muted">{name(entry.promptQuestion)}</p>
                    <LogText className="text-sm text-secondary leading-relaxed">{entry.promptAnswer}</LogText>
                  </div>
                )}
                {entry.notesForTomorrow && (
                  <p dir="auto" className="mt-1 text-sm text-secondary">
                    <span className="font-semibold text-muted">{t('journal.next')}: </span>
                    {entry.notesForTomorrow}
                  </p>
                )}
                {entry.gratitude?.length > 0 && (
                  <p className="mt-1 text-sm text-secondary">
                    <span className="font-semibold text-muted">{t('reflection.gratitude')}: </span>
                    {entry.gratitude.join(' · ')}
                  </p>
                )}
              </LogRow>
            ))}
          </LogList>
        )}
        {!loading && <ShowMore total={entries.length} visible={visibleCount} onMore={() => setVisibleCount((n) => n + 10)} />}
      </div>

      <JournalEntryModal request={writing} onClose={() => setWriting(null)} onSaved={handleSaved} />
    </div>
  );
};

export default Journal;
