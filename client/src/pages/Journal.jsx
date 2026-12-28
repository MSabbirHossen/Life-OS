import React, { useState, useEffect, useRef } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { LogHeader, LogList, LogRow, LogText } from '../components/Log';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More } from '../components/FormKit';
import { MOODS, moodOptions, toggle } from '../config/moods';
import { EmptyState } from '../components/EmptyState';
import { ShowMore } from '../components/ShowMore';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { DateInput } from '../components/DateInput';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { GuidedReflectionModal } from '../components/GuidedReflectionModal';
import { InkPad } from '../components/InkPad';
import { EntryInk, InkLoadFailed, InkPreview, loadInk } from '../components/InkPreview';
import { Logo } from '../components/Logo';
import { useBackSwipeGuard } from '../hooks/useBackSwipeGuard';
import {
  BookOpen,
  Plus,
  RefreshCw,
  PenLine,
  Signature,
  X,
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

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGuidedModalOpen, setIsGuidedModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);

  // Form State
  const [formDate, setFormDate] = useState(selectedDate || getFormattedDate());
  const [summary, setSummary] = useState('');
  const [selectedMoods, setSelectedMoods] = useState([]);
  const [highlights, setHighlights] = useState('');
  const [problemsFaced, setProblemsFaced] = useState('');
  const [gratitudeList, setGratitudeList] = useState(['']);
  const [notesForTomorrow, setNotesForTomorrow] = useState('');
  const [promptAnswer, setPromptAnswer] = useState('');
  const [formPromptQuestion, setFormPromptQuestion] = useState('');

  // Handwriting: null while it loads, and only sent when it was changed.
  const [ink, setInk] = useState('');
  const [inkChanged, setInkChanged] = useState(false);
  const [inkFailed, setInkFailed] = useState(false);
  const [isPadOpen, setIsPadOpen] = useState(false);
  const [padQuestion, setPadQuestion] = useState('');
  const inkRef = useRef(null);
  const inkFor = useRef(null); // The entry the form is showing.
  useBackSwipeGuard(isModalOpen);

  const showInk = async (entry) => {
    inkFor.current = entry;
    setInkChanged(false);
    setInkFailed(false);
    setInk(entry?.hasInk ? null : '');
    if (!entry?.hasInk) return;
    try {
      const saved = await loadInk(entry);
      if (inkFor.current === entry) setInk(saved);
    } catch (err) {
      console.error('Failed to load handwriting', err);
      if (inkFor.current === entry) setInkFailed(true);
    }
  };

  const changeInk = (next) => {
    setInk(next);
    setInkChanged(true);
    // Tells the modal that there is something to lose.
    inkRef.current?.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const closePad = (next) => {
    setIsPadOpen(false);
    if (next !== null) changeInk(next);
  };

  // Fetch Guided Prompt
  const fetchPrompt = async () => {
    setLoadingPrompt(true);
    try {
      const res = await api.get('/journal/prompt');
      if (res.data) {
        setPrompt(res.data);
        if (!editingEntry && res.data.question) {
          setFormPromptQuestion(res.data.question);
        }
      }
    } catch (err) {
      console.error('Failed to fetch journal prompt', err);
    } finally {
      setLoadingPrompt(false);
    }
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
  }, [selectedDate]);
  useSyncRefresh(() => fetchEntries(false));

  const openCreateModal = () => {
    // A day has one entry: writing again continues it.
    const written = entries.find((e) => e.date === (selectedDate || getFormattedDate()));
    if (written) {
      openEditModal(written);
      return;
    }
    setEditingEntry(null);
    setFormDate(selectedDate || getFormattedDate());
    setSummary('');
    setSelectedMoods([]);
    setHighlights('');
    setProblemsFaced('');
    setGratitudeList(['']);
    setNotesForTomorrow('');
    setPromptAnswer('');
    setFormPromptQuestion(prompt ? prompt.question : '');
    showInk(null);
    setIsModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setFormDate(entry.date);
    setSummary(entry.summary || '');
    setSelectedMoods(entry.moods || []);
    setHighlights(entry.highlights || '');
    setProblemsFaced(entry.problemsFaced || '');
    setGratitudeList(entry.gratitude && entry.gratitude.length ? entry.gratitude : ['']);
    setNotesForTomorrow(entry.notesForTomorrow || '');
    setPromptAnswer(entry.promptAnswer || '');
    setFormPromptQuestion(entry.promptQuestion || (prompt ? prompt.question : ''));
    showInk(entry);
    setIsModalOpen(true);
  };

  // The question is printed on the page in the language it was read in.
  const openPad = (question) => {
    setPadQuestion(question ? name(question) : '');
    setIsPadOpen(true);
  };

  // `typed` is what was already filled in next to the question.
  const answerByHand = (question, typed = {}) => {
    const written = entries.find((e) => e.date === (selectedDate || getFormattedDate()));
    openCreateModal();
    // A typed answer keeps the question it belongs to.
    if (typed.answer?.trim() || !written?.promptAnswer) setFormPromptQuestion(question);
    if (typed.answer?.trim()) setPromptAnswer(typed.answer);
    if (typed.moods?.length) setSelectedMoods(typed.moods);
    if (typed.highlights?.trim()) setHighlights(typed.highlights);
    if (typed.gratitude?.length) setGratitudeList(typed.gratitude);
    if (typed.tomorrow?.trim()) setNotesForTomorrow(typed.tomorrow);
    openPad(question);
  };

  const gratitudeRef = useRef(null);

  const handleGratitudeChange = (index, value) => {
    setGratitudeList(gratitudeList.map((g, i) => (i === index ? value : g)));
  };

  // Adds a row and moves there, unless the last one is still empty.
  const addGratitudeItem = () => {
    if (gratitudeList[gratitudeList.length - 1]?.trim()) setGratitudeList([...gratitudeList, '']);
    setTimeout(() => [...gratitudeRef.current.querySelectorAll('input')].pop()?.focus());
  };

  const removeGratitudeItem = (index) => {
    const rest = gratitudeList.filter((_, i) => i !== index);
    setGratitudeList(rest.length ? rest : ['']);
  };

  const isEmptyEntry =
    ink === '' && !selectedMoods.length && ![summary, highlights, problemsFaced, notesForTomorrow, promptAnswer, ...gratitudeList].some((text) => text.trim());

  const handleSubmit = async () => {
    const payload = {
      date: formDate,
      summary,
      moods: selectedMoods,
      highlights,
      problemsFaced,
      gratitude: gratitudeList.filter((g) => g.trim().length > 0),
      notesForTomorrow,
      promptQuestion: formPromptQuestion,
      promptAnswer,
      ...(inkChanged ? { ink } : {}),
    };

    if (!user) {
      const mockEntry = {
        _id: editingEntry?._id || `guest-journal-${Date.now()}`,
        ...payload,
        ink: ink || '',
        hasInk: Boolean(ink),
        createdAt: new Date().toISOString(),
      };
      if (editingEntry) {
        setEntries((prev) => prev.map((item) => (item._id === editingEntry._id ? mockEntry : item)));
        notifyGuestAction();
      } else {
        setEntries((prev) => [mockEntry, ...prev]);
        notifyGuestAction();
      }
      setIsModalOpen(false);
      return;
    }

    try {
      let saved;
      if (editingEntry) {
        saved = await api.put(`/journal/${editingEntry._id}`, payload);
      } else {
        // The chosen day may already have an entry. Blanks are left out, so they
        // don't erase what is in it.
        saved = await api.post('/journal', Object.fromEntries(Object.entries(payload).filter(([, value]) => value.length > 0)));
      }
      // A server without this feature drops handwriting and says nothing.
      if (inkChanged && ink && !saved.data?.hasInk) {
        notifyError(null, t('journal.ink.notSaved'));
        return;
      }
      if (editingEntry) notifyUpdated('Journal entry');
      else notifyCreated('Journal entry');
      setIsModalOpen(false);
      fetchEntries();
    } catch (err) {
      console.error('Failed to save journal entry', err);
      notifyError(err, t('toast.saveFailed'));
    }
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

  const inkLabel = (date) => t('journal.ink.label').replace('{date}', formatLongDate(date, language));

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('journal.title', 'Journal')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <>
            <button type="button" onClick={() => setIsGuidedModalOpen(true)} className={`${pill.base} ${pill.surface} rounded-full`}>
              <PenLine className="w-4 h-4" aria-hidden="true" />
              {t('journal.guided', 'Answer a question')}
            </button>
            <button
              type="button"
              onClick={() => {
                openCreateModal();
                openPad();
              }}
              className={`${pill.base} ${pill.surface} rounded-full max-md:hidden`}
            >
              <Signature className="w-4 h-4" aria-hidden="true" />
              {t('journal.ink.write')}
            </button>
            <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.newEntry', 'New entry')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchEntries()} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Prompt of the day */}
        <Tile tone="indigo" title={t('journal.prompt', 'Today’s prompt')} className="col-span-2 lg:row-span-2">
          {prompt?.category && <Meta className="font-semibold">{name(prompt.category)}</Meta>}
          <p className="font-heading text-2xl sm:text-[1.75rem] font-bold leading-snug tracking-tight text-wrap-balance">
            “{name(prompt?.question) || t('today.fallbackPrompt', 'What is one intentional choice you made today that your future self will thank you for?')}”
          </p>
          <div className="flex flex-wrap gap-2 mt-auto">
            <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary}`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.answer', 'Answer it')}
            </button>
            {prompt?.question && (
              <button type="button" onClick={() => answerByHand(prompt.question)} className={`${pill.base} ${pill.surface}`}>
                <Signature className="w-4 h-4" aria-hidden="true" />
                {t('journal.ink.answer')}
              </button>
            )}
            <button type="button" onClick={fetchPrompt} disabled={loadingPrompt} className={`${pill.base} ${pill.surface} disabled:opacity-60`}>
              <RefreshCw className={`w-4 h-4 ${loadingPrompt ? 'animate-spin' : ''}`} aria-hidden="true" />
              {t('journal.another', 'Another prompt')}
            </button>
          </div>
        </Tile>

        {/* Written today? */}
        <Tile tone={writtenToday ? 'teal' : 'plain'} title={isToday ? t('journal.today', 'Today') : formatLongDate(activeDate, language, { day: 'numeric', month: 'short' })}>
          <p className="font-heading text-xl font-bold leading-snug">
            {writtenToday ? t('journal.written', 'Entry written') : t('journal.notYet', 'Nothing written yet')}
          </p>
          {writtenToday ? (
            <Meta className="mt-auto">{t('journal.writtenHint', 'You can edit it below.')}</Meta>
          ) : (
            <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.surface} self-start mt-auto`}>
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
            onAction={openCreateModal}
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
                onEdit={() => openEditModal(entry)}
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

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setIsPadOpen(false);
        }}
        title={t(editingEntry ? 'reflection.editEntry' : 'reflection.newEntry')}
        subtitle={formatLongDate(formDate, language)}
        icon={BookOpen}
        size="md"
      >
        <ModalForm onSubmit={handleSubmit}>
          {!editingEntry && <DateInput value={formDate} onChange={setFormDate} required />}

          <Field label={t('form.howWasToday')} optional>
            <textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} className="textarea-base" data-autofocus />
          </Field>

          <div ref={inkRef} role="group" aria-labelledby="ink-label">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span id="ink-label" className="text-sm font-semibold text-secondary">
                {t('journal.ink.title')} <span className="font-normal text-muted">({t('form.optional')})</span>
              </span>
              {ink && <LabelAction onClick={() => changeInk('')}>{t('journal.ink.remove')}</LabelAction>}
            </div>
            {inkFailed ? (
              <InkLoadFailed onRetry={() => showInk(editingEntry)} />
            ) : ink === null ? (
              <Logo size="xs" loading />
            ) : (
              <>
                {ink && (
                  <div className="mb-2 p-2 rounded-[14px] border border-theme">
                    <InkPreview ink={ink} label={inkLabel(formDate)} maxHeight={220} />
                  </div>
                )}
                <button type="button" onClick={() => openPad()} className={`${pill.base} ${pill.subtle} w-full justify-center`}>
                  <Signature className="w-4 h-4" aria-hidden="true" />
                  {t(ink ? 'journal.ink.more' : 'journal.ink.write')}
                </button>
              </>
            )}
          </div>

          <Choices label={t('reflection.mood')} optional value={selectedMoods} onChange={(m) => setSelectedMoods(toggle(selectedMoods, m))} options={moodOptions(t)} />

          {formPromptQuestion && (
            <div className="p-4 rounded-[20px] bg-[var(--tone-indigo-bg)]">
              <p id="journal-question" className="font-heading text-lg font-bold leading-snug text-[var(--tone-indigo-fg)]">{name(formPromptQuestion)}</p>
              <textarea
                rows={2}
                aria-labelledby="journal-question"
                placeholder={t('reflection.writeReflectionPrompt')}
                value={promptAnswer}
                onChange={(e) => setPromptAnswer(e.target.value)}
                className="textarea-base !bg-surface mt-3 mb-2"
              />
              {ink !== null && (
                <LabelAction onClick={() => openPad(formPromptQuestion)}>
                  <Signature className="w-4 h-4" aria-hidden="true" />
                  {t('journal.ink.answer')}
                </LabelAction>
              )}
            </div>
          )}

          <div role="group" aria-labelledby="gratitude-label" ref={gratitudeRef}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span id="gratitude-label" className="text-sm font-semibold text-secondary">
                {t('reflection.gratitudeList')} <span className="font-normal text-muted">({t('form.optional')})</span>
              </span>
              <LabelAction onClick={addGratitudeItem}>{t('reflection.addBlessing')}</LabelAction>
            </div>
            <div className="flex flex-col gap-2">
              {gratitudeList.map((g, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label={`${t('reflection.gratitudeList')} ${num(idx + 1)}`}
                    placeholder={t('reflection.appreciatePlaceholder')}
                    value={g}
                    onChange={(e) => handleGratitudeChange(idx, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      addGratitudeItem();
                    }}
                    className="input-base"
                  />
                  {gratitudeList.length > 1 && (
                    <button type="button" onClick={() => removeGratitudeItem(idx)} className="icon-btn icon-btn-danger" aria-label={`${t('form.remove')} ${num(idx + 1)}`}>
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <More open={Boolean(highlights || problemsFaced || notesForTomorrow)}>
            <Field label={t('reflection.wins')} optional>
              <textarea rows={2} placeholder={t('reflection.winsPlaceholder')} value={highlights} onChange={(e) => setHighlights(e.target.value)} className="textarea-base" />
            </Field>
            <Field label={t('reflection.obstacles')} optional>
              <textarea rows={2} placeholder={t('reflection.obstaclesPlaceholder')} value={problemsFaced} onChange={(e) => setProblemsFaced(e.target.value)} className="textarea-base" />
            </Field>
            <Field label={t('reflection.tomorrowPlan')} optional>
              <input type="text" placeholder={t('reflection.tomorrowPlaceholder')} value={notesForTomorrow} onChange={(e) => setNotesForTomorrow(e.target.value)} className="input-base" />
            </Field>
          </More>

          <ModalFooter disabled={isEmptyEntry} submitLabel={editingEntry ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* After the form, so that it opens on top of it. */}
      {isPadOpen && ink !== null && <InkPad ink={ink} question={padQuestion} onDone={closePad} />}

      {/* Guided Reflection Modal */}
      <GuidedReflectionModal
        isOpen={isGuidedModalOpen}
        onClose={() => setIsGuidedModalOpen(false)}
        onWriteByHand={({ question, ...typed }) => {
          setIsGuidedModalOpen(false);
          answerByHand(question, typed);
        }}
        selectedDate={activeDate}
        onSaveSuccess={() => {
          fetchEntries();
          fetchPrompt();
        }}
      />
    </div>
  );
};

export default Journal;
