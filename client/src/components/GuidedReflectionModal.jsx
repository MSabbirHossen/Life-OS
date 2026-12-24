import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Badge } from './Badge';
import { Shuffle, Save } from 'lucide-react';
import api from '../utils/api';
import { notifyCreated, notifyError, notifyGuestAction } from '../utils/alerts';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

const GUIDED_QUESTIONS = [
  { question: "What went well today?", category: "Gratitude" },
  { question: "What was the hardest decision you made today?", category: "Growth" },
  { question: "Name three things you are thankful for.", category: "Gratitude" },
  { question: "How was your salah today?", category: "Deen" },
  { question: "What did you finish today?", category: "Productivity" },
  { question: "Who did you spend time with today?", category: "Relationships" },
  { question: "What would make tomorrow easier?", category: "Growth" },
  { question: "What is your main intention for tomorrow?", category: "Deen" },
  { question: "What would you do differently today?", category: "Mindset" },
  { question: "What tired you out today?", category: "Mindset" },
  { question: "What did you learn about yourself today?", category: "Growth" },
  { question: "What did not go to plan today?", category: "Discipline" },
  { question: "What do you often forget to be thankful for?", category: "Gratitude" },
  { question: "What are you worried about?", category: "Mindset" },
  { question: "How did you feel today, and why?", category: "Mindset" },
  { question: "What did you learn today?", category: "Growth" },
  { question: "What did you do for your health today?", category: "Productivity" },
  { question: "When were you patient today?", category: "Relationships" },
  { question: "Which ayah or hadith did you think about today?", category: "Deen" },
  { question: "What do you need to do first tomorrow?", category: "Productivity" },
  { question: "What did you try for the first time?", category: "Growth" },
  { question: "How much time did you spend on your phone?", category: "Discipline" },
  { question: "What made you laugh today?", category: "Gratitude" },
  { question: "What have you been putting off?", category: "Mindset" },
  { question: "What did you spend money on today? Was it worth it?", category: "Discipline" },
  { question: "What did you enjoy today?", category: "Gratitude" },
  { question: "What conversation do you remember from today?", category: "Relationships" },
  { question: "Did you get enough rest?", category: "Mindset" },
  { question: "What did you do today even though you did not feel like it?", category: "Discipline" },
  { question: "What do you want to remember about today?", category: "Growth" },
];

export const GuidedReflectionModal = ({ isOpen, onClose, selectedDate, onSaveSuccess }) => {
  const { t } = useLanguage();
  const { user } = useAuth();

  const MOODS = [
    { label: t('reflection.moodGreat'), emoji: '😊', value: 'great', color: 'border-emerald-500 bg-emerald-500/10 text-emerald-500' },
    { label: t('reflection.moodEnergized'), emoji: '😄', value: 'energized', color: 'border-amber-500 bg-amber-500/10 text-amber-500' },
    { label: t('reflection.moodPeaceful'), emoji: '😌', value: 'peaceful', color: 'border-indigo-500 bg-indigo-500/10 text-indigo-500' },
    { label: t('reflection.moodNeutral'), emoji: '😐', value: 'neutral', color: 'border-zinc-500 bg-zinc-500/10 text-zinc-500' },
    { label: t('reflection.moodTired'), emoji: '🥱', value: 'tired', color: 'border-purple-500 bg-purple-500/10 text-purple-500' },
    { label: t('reflection.moodLow'), emoji: '😔', value: 'low', color: 'border-rose-500 bg-rose-500/10 text-rose-500' },
  ];

  const [currentPrompt, setCurrentPrompt] = useState(GUIDED_QUESTIONS[0]);
  const [mood, setMood] = useState('great');
  const [promptAnswer, setPromptAnswer] = useState('');
  const [summary, setSummary] = useState('');
  const [highlights, setHighlights] = useState('');
  const [gratitude, setGratitude] = useState('');
  const [nextDayNotes, setNextDayNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Shuffle random prompt
  const handleShuffle = () => {
    const randomIndex = Math.floor(Math.random() * GUIDED_QUESTIONS.length);
    setCurrentPrompt(GUIDED_QUESTIONS[randomIndex]);
  };

  useEffect(() => {
    if (isOpen) {
      handleShuffle();
      // Fetch existing journal for date
      const fetchJournal = async () => {
        setLoading(true);
        try {
          const res = await api.get(`/journal?date=${selectedDate}`);
          if (res.data) {
            if (res.data.mood) setMood(res.data.mood);
            if (res.data.promptAnswer) setPromptAnswer(res.data.promptAnswer);
            if (res.data.summary) setSummary(res.data.summary);
            if (res.data.highlights) setHighlights(res.data.highlights);
            if (res.data.gratitude) setGratitude(res.data.gratitude);
            if (res.data.nextDayNotes) setNextDayNotes(res.data.nextDayNotes);
          }
        } catch (e) {
          console.error(e);
        } finally {
          setLoading(false);
        }
      };
      fetchJournal();
    }
  }, [isOpen, selectedDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      notifyGuestAction('Journal entry', 'added');
      if (onSaveSuccess) onSaveSuccess();
      onClose();
      return;
    }
    setSaving(true);

    try {
      await api.post('/journal', {
        date: selectedDate,
        mood,
        promptQuestion: currentPrompt.question,
        promptCategory: currentPrompt.category,
        promptAnswer,
        summary,
        highlights,
        gratitude,
        nextDayNotes,
      });
      notifyCreated('Journal entry');
      if (onSaveSuccess) onSaveSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to save reflection', err);
      notifyError(err, 'Failed to save reflection');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('reflection.guidedReflection', 'Answer a question')} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="space-y-5 pb-1">
        {/* Random Prompt Box */}
        <div className="p-4 sm:p-5 rounded-[22px] bg-[var(--tone-indigo-bg)] relative transition-all">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <Badge variant="purple" size="xs">
              {t('reflection.guidedPrompt')}
            </Badge>
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold text-secondary hover:text-primary bg-surface/60 hover:bg-surface border border-theme/60 transition-all cursor-pointer active:scale-95 "
              title={t('reflection.shufflePrompt')}
            >
              <Shuffle className="w-3.5 h-3.5 text-accent" /> {t('reflection.shufflePrompt')}
            </button>
          </div>
          
          <h3 className="text-sm sm:text-base font-bold text-primary leading-relaxed">
            {currentPrompt.question}
          </h3>
          
          <textarea
            value={promptAnswer}
            onChange={(e) => setPromptAnswer(e.target.value)}
            placeholder={t('reflection.writeReflectionPrompt')}
            rows={3}
            className="textarea-base mt-3 min-h-[80px] text-sm bg-surface/90 placeholder:text-muted"
          />
        </div>

        {/* Mood Selector Strip */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-bold text-secondary">
              {t('reflection.mood')}
            </label>
            <span className="text-[13px] font-medium text-secondary capitalize">
              {t('reflection.selected')} <span className="font-bold text-primary">{MOODS.find((m) => m.value === mood)?.label || mood}</span>
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
            {MOODS.map((m) => {
              const isSelected = mood === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMood(m.value)}
                  className={`py-2.5 px-2 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? `${m.color} border-2 ring-2 ring-accent/20`
                      : 'border-theme bg-subtle/40 text-secondary hover:bg-subtle hover:text-primary hover:border-theme/80'
                  }`}
                >
                  <span className="text-xl leading-none">{m.emoji}</span>
                  <span className={`text-xs font-semibold ${isSelected ? 'text-primary' : 'text-secondary'}`}>
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Col Grid: Highlights & Gratitude */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5 flex items-center gap-1.5">
              {t('reflection.wins')}
            </label>
            <textarea
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder={t('reflection.winsPlaceholder')}
              rows={3}
              className="textarea-base min-h-[80px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5 flex items-center gap-1.5">
              {t('reflection.gratitude')}
            </label>
            <textarea
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder={t('reflection.gratitudePlaceholder')}
              rows={3}
              className="textarea-base min-h-[80px] text-sm"
            />
          </div>
        </div>

        {/* Next Day Notes */}
        <div>
          <label className="block text-xs font-bold text-secondary mb-1.5 flex items-center gap-1.5">
            {t('reflection.tomorrowPlan')}
          </label>
          <input
            type="text"
            value={nextDayNotes}
            onChange={(e) => setNextDayNotes(e.target.value)}
            placeholder={t('reflection.tomorrowPlaceholder')}
            className="input-base text-sm"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-theme/60 mt-2">
          <Button variant="ghost" size="md" type="button" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="submit"
            icon={Save}
            loading={saving}
          >
            {t('reflection.saveReflection')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default GuidedReflectionModal;
