import React, { useState, useEffect, useRef } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { Card } from '../components/Card';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More } from '../components/FormKit';
import { MOODS, moodOptions, toggle } from '../config/moods';
import { EmptyState } from '../components/EmptyState';
import { ShowMore } from '../components/ShowMore';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { DateInput } from '../components/DateInput';
import { getFormattedDate, formatDisplayDate } from '../utils/dateHelpers';
import { GuidedReflectionModal } from '../components/GuidedReflectionModal';
import {
  BookOpen,
  Plus,
  RefreshCw,
  Trash2,
  Edit2,
  Calendar,
  Heart,
  PenLine,
  X,
} from 'lucide-react';

export const Journal = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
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

  const fetchEntries = async () => {
    setLoading(true);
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
    setIsModalOpen(true);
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
    !selectedMoods.length && ![summary, highlights, problemsFaced, notesForTomorrow, promptAnswer, ...gratitudeList].some((text) => text.trim());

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
    };

    if (!user) {
      const mockEntry = {
        _id: editingEntry?._id || `guest-journal-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingEntry) {
        setEntries((prev) => prev.map((item) => (item._id === editingEntry._id ? mockEntry : item)));
        notifyGuestAction('Journal entry', 'updated');
      } else {
        setEntries((prev) => [mockEntry, ...prev]);
        notifyGuestAction('Journal entry', 'created');
      }
      setIsModalOpen(false);
      return;
    }

    try {
      if (editingEntry) {
        await api.put(`/journal/${editingEntry._id}`, payload);
        notifyUpdated('Journal entry');
      } else {
        // The chosen day may already have an entry. Blanks are left out, so they
        // don't erase what is in it.
        await api.post('/journal', Object.fromEntries(Object.entries(payload).filter(([, value]) => value.length > 0)));
        notifyCreated('Journal entry');
      }
      setIsModalOpen(false);
      fetchEntries();
    } catch (err) {
      console.error('Failed to save journal entry', err);
      notifyError(err, 'Failed to save journal entry');
    }
  };

  const handleDelete = async (targetId) => {
    const entry = entries.find((item) => item._id === targetId);
    const isConfirmed = await confirmDelete('journal', formatDisplayDate(entry?.date));
    if (!isConfirmed) return;

    setEntries((prev) => prev.filter((item) => item._id !== targetId));

    if (!user) {
      notifyGuestAction('Journal entry', 'deleted');
      return;
    }

    try {
      await api.delete(`/journal/${targetId}`);
      notifyDeleted('Journal entry');
      fetchEntries();
    } catch (err) {
      console.error('Failed to delete entry', err);
      notifyError(err, 'Failed to delete entry');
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
          {prompt?.category && <Meta className="font-semibold">{prompt.category}</Meta>}
          <p className="font-heading text-2xl sm:text-[1.75rem] font-bold leading-snug tracking-tight text-wrap-balance">
            “{prompt?.question || t('today.fallbackPrompt', 'What is one intentional choice you made today that your future self will thank you for?')}”
          </p>
          <div className="flex flex-wrap gap-2 mt-auto">
            <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary}`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.answer', 'Answer it')}
            </button>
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
          <Big>{t('today.days', '{n} days').replace('{n}', num(writingStreak))}</Big>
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-primary tracking-tight">{t('reflection.journalEntries')}</h2>
          <span className="text-xs font-semibold text-secondary">{entries.length} {t('reflection.entriesRecorded')}</span>
        </div>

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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {entries.slice(0, visibleCount).map((entry) => (
              <Card
                key={entry._id}
                hover
                bottomMeta={entry.autoTags?.map((tag, i) => (
                  <Badge key={i} variant="primary" size="xs">
                    {tag}
                  </Badge>
                ))}
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(entry)}
                      className="icon-btn"
                      title={t('common.edit')}
                      aria-label={t('common.edit')}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry._id)}
                      className="icon-btn icon-btn-danger"
                      title={t('common.delete')}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-4 pb-2">
                  {/* Top: Date & Moods */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-accent" />
                      <span className="text-xs font-bold text-primary">
                        {formatDisplayDate(entry.date)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {entry.moods?.map((m, idx) => (
                        <Badge key={idx} variant="neutral" size="xs">
                          {t(`journal.moods.${m}`, m)}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Summary */}
                  {entry.summary && (
                    <p className="text-sm text-primary font-medium leading-relaxed">{entry.summary}</p>
                  )}

                  {/* Prompt Q&A */}
                  {entry.promptQuestion && entry.promptAnswer && (
                    <div className="p-3 bg-subtle rounded-2xl text-xs space-y-1">
                      <span className="font-bold text-accent block">"{entry.promptQuestion}"</span>
                      <p className="text-secondary italic">{entry.promptAnswer}</p>
                    </div>
                  )}

                  {/* Highlights / Gratitude Chips */}
                  {entry.gratitude && entry.gratitude.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[13px] font-bold text-secondary flex items-center gap-1">
                        <Heart className="w-3 h-3 text-rose-500" /> {t('reflection.gratitude')}
                      </span>
                      <ul className="text-xs text-secondary space-y-1 pl-4 list-disc">
                        {entry.gratitude.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                </div>
              </Card>
            ))}
          </div>
        )}
        {!loading && <ShowMore total={entries.length} visible={visibleCount} onMore={() => setVisibleCount((n) => n + 10)} />}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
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

          <Choices label={t('reflection.mood')} optional value={selectedMoods} onChange={(m) => setSelectedMoods(toggle(selectedMoods, m))} options={moodOptions(t)} />

          {formPromptQuestion && (
            <div className="p-4 rounded-[20px] bg-[var(--tone-indigo-bg)]">
              <p id="journal-question" className="font-heading text-lg font-bold leading-snug text-[var(--tone-indigo-fg)]">{formPromptQuestion}</p>
              <textarea
                rows={2}
                aria-labelledby="journal-question"
                placeholder={t('reflection.writeReflectionPrompt')}
                value={promptAnswer}
                onChange={(e) => setPromptAnswer(e.target.value)}
                className="textarea-base !bg-surface mt-3"
              />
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

      {/* Guided Reflection Modal */}
      <GuidedReflectionModal
        isOpen={isGuidedModalOpen}
        onClose={() => setIsGuidedModalOpen(false)}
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
