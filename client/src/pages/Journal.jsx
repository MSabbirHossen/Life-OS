import React, { useState, useEffect } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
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
  Sparkles,
  RefreshCw,
  Trash2,
  Edit2,
  Tag,
  Calendar,
  Heart,
} from 'lucide-react';

const MOOD_OPTIONS = [
  { label: 'Happy', emoji: '😊' },
  { label: 'Productive', emoji: '🚀' },
  { label: 'Calm', emoji: '😌' },
  { label: 'Tired', emoji: '😴' },
  { label: 'Frustrated', emoji: '😤' },
  { label: 'Reflective', emoji: '🤔' },
];

export const Journal = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [prompt, setPrompt] = useState(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGuidedModalOpen, setIsGuidedModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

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

  const handleMoodToggle = (moodLabel) => {
    setSelectedMoods((prev) =>
      prev.includes(moodLabel) ? prev.filter((m) => m !== moodLabel) : [...prev, moodLabel]
    );
  };

  const handleGratitudeChange = (index, value) => {
    const updated = [...gratitudeList];
    updated[index] = value;
    setGratitudeList(updated);
  };

  const addGratitudeItem = () => {
    setGratitudeList([...gratitudeList, '']);
  };

  const removeGratitudeItem = (index) => {
    setGratitudeList(gratitudeList.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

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
        await api.post('/journal', payload);
        notifyCreated('Journal entry');
      }
      setIsModalOpen(false);
      fetchEntries();
    } catch (err) {
      console.error('Failed to save journal entry', err);
      notifyError(err, 'Failed to save journal entry');
    }
  };

  const handleDelete = async (entryId) => {
    const targetId = entryId || deleteId;
    if (!targetId) return;

    const isConfirmed = await confirmDelete('Journal Entry');
    if (!isConfirmed) return;

    setEntries((prev) => prev.filter((item) => item._id !== targetId));

    if (!user) {
      notifyGuestAction('Journal entry', 'deleted');
      setDeleteId(null);
      return;
    }

    try {
      await api.delete(`/journal/${targetId}`);
      notifyDeleted('Journal entry');
      setDeleteId(null);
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
    return MOOD_OPTIONS.find((o) => o.label === best[0]) || { label: best[0], emoji: '📝' };
  })();

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('journal.title', 'Journal')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <>
            <button type="button" onClick={() => setIsGuidedModalOpen(true)} className={`${pill.base} ${pill.surface} rounded-full`}>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {t('journal.guided', 'Guided reflection')}
            </button>
            <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('journal.newEntry', 'New entry')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchEntries()} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Prompt of the day */}
        <Tile tone="indigo" title={t('journal.prompt', 'Today’s prompt')} className="sm:col-span-2 lg:row-span-2">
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
                {t(`journal.moods.${topMood.label}`, topMood.label)} · {t('journal.moodHint', 'in your last 30 entries')}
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
          <LoadingScreen fullScreen={false} message="Loading journal entries..." size="md" />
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
            {entries.map((entry) => (
              <Card
                key={entry._id}
                hover
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEditModal(entry)}
                      className="p-1.5 rounded-lg bg-surface border border-theme text-secondary hover:text-accent hover:border-accent/40 hover:bg-accent/10 shadow-xs transition-all cursor-pointer"
                      title={t('common.edit')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(entry._id)}
                      className="p-1.5 rounded-lg bg-surface border border-theme text-secondary hover:text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 shadow-xs transition-all cursor-pointer"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
                          {m}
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
                    <div className="p-3 bg-subtle rounded-xl border border-theme text-xs space-y-1">
                      <span className="font-bold text-accent block">"{entry.promptQuestion}"</span>
                      <p className="text-secondary italic">{entry.promptAnswer}</p>
                    </div>
                  )}

                  {/* Highlights / Gratitude Chips */}
                  {entry.gratitude && entry.gratitude.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-secondary uppercase tracking-wider flex items-center gap-1">
                        <Heart className="w-3 h-3 text-rose-500" /> {t('reflection.gratitude')}
                      </span>
                      <ul className="text-xs text-secondary space-y-1 pl-4 list-disc">
                        {entry.gratitude.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Auto Tags */}
                  {entry.autoTags && entry.autoTags.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-subtle flex-wrap">
                      <Tag className="w-3.5 h-3.5 text-secondary" />
                      {entry.autoTags.map((tag, i) => (
                        <Badge key={i} variant="primary" size="xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEntry ? `${t('common.edit')} ${t('reflection.title')}` : t('reflection.newEntry')}
        subtitle={`${t('reflection.recordingThoughtsFor')} ${formatDisplayDate(formDate)}`}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 pb-1">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left Column: Date, Moods, Wins, Challenges, Tomorrow */}
            <div className="md:col-span-6 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                <div className="sm:col-span-5">
                  <DateInput
                    label={t('common.date')}
                    value={formDate}
                    onChange={setFormDate}
                    required
                  />
                </div>
                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">
                    {t('reflection.mood')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {MOOD_OPTIONS.map((m) => {
                      const isSelected = selectedMoods.includes(m.label);
                      return (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => handleMoodToggle(m.label)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer select-none ${
                            isSelected
                              ? 'bg-accent/15 border-accent text-accent shadow-xs'
                              : 'bg-subtle text-secondary border-theme hover:text-primary hover:bg-subtle/80'
                          }`}
                        >
                          <span>{m.emoji}</span>
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Wins & Highlights */}
              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span>✨</span> {t('reflection.wins')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('reflection.winsPlaceholder')}
                  value={highlights}
                  onChange={(e) => setHighlights(e.target.value)}
                  className="textarea-base min-h-[65px] text-xs"
                />
              </div>

              {/* Obstacles & Challenges */}
              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span>⚡</span> {t('reflection.obstacles')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('reflection.obstaclesPlaceholder')}
                  value={problemsFaced}
                  onChange={(e) => setProblemsFaced(e.target.value)}
                  className="textarea-base min-h-[65px] text-xs"
                />
              </div>

              {/* Notes for Tomorrow */}
              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span>🎯</span> {t('reflection.tomorrowPlan')}
                </label>
                <input
                  type="text"
                  placeholder={t('reflection.tomorrowPlaceholder')}
                  value={notesForTomorrow}
                  onChange={(e) => setNotesForTomorrow(e.target.value)}
                  className="input-base text-xs"
                />
              </div>
            </div>

            {/* Right Column: Guided Reflection Prompt & Gratitude List */}
            <div className="md:col-span-6 space-y-3.5">
              {/* Guided Prompt Card */}
              {formPromptQuestion ? (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-indigo-500/5 border border-indigo-500/25 shadow-xs space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="purple" size="xs">
                      <Sparkles className="w-3 h-3 mr-1 text-purple-500" /> {t('reflection.guidedPrompt')}
                    </Badge>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-primary leading-snug">
                    "{formPromptQuestion}"
                  </h4>
                  <textarea
                    rows={2}
                    placeholder={t('reflection.writeReflectionPrompt')}
                    value={promptAnswer}
                    onChange={(e) => setPromptAnswer(e.target.value)}
                    className="textarea-base text-xs bg-surface/90 placeholder:text-muted min-h-[55px]"
                  />
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-subtle/50 border border-theme space-y-1 text-xs">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider">
                    {t('common.notes')} / Summary
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Daily overall reflection and summary..."
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="textarea-base text-xs min-h-[65px]"
                  />
                </div>
              )}

              {/* Gratitude List */}
              <div className="p-3.5 rounded-2xl bg-subtle/40 border border-theme space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                    <span>🙏</span> {t('reflection.gratitudeList')}
                  </label>
                  <button
                    type="button"
                    onClick={addGratitudeItem}
                    className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:text-accent-hover transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t('reflection.addBlessing')}
                  </button>
                </div>
                <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                  {gratitudeList.map((g, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0 text-accent font-bold text-[10px]">
                        #{idx + 1}
                      </div>
                      <input
                        type="text"
                        placeholder={`${t('reflection.appreciatePlaceholder')} #${idx + 1}...`}
                        value={g}
                        onChange={(e) => handleGratitudeChange(idx, e.target.value)}
                        className="input-base text-xs py-1.5"
                      />
                      {gratitudeList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeGratitudeItem(idx)}
                          className="p-1.5 text-secondary hover:text-rose-600 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
                          title={t('common.delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-theme/60 mt-1">
            <Button variant="ghost" size="md" type="button" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="gradient" size="md">
              {editingEntry ? t('common.update') : t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title={t('common.confirmDeleteTitle')}
        subtitle={t('common.confirmDeleteDesc')}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary">
            {t('reflection.deleteJournalDesc')}
          </p>
          <div className="flex justify-end gap-3 pt-3 border-t border-subtle">
            <Button variant="secondary" onClick={() => setDeleteId(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              {t('common.delete')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Guided Reflection Modal */}
      <GuidedReflectionModal
        isOpen={isGuidedModalOpen}
        onClose={() => setIsGuidedModalOpen(false)}
        selectedDate={formDate}
        onSaveSuccess={() => {
          fetchEntries();
          fetchPrompt();
        }}
      />
    </div>
  );
};

export default Journal;
