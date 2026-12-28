import React, { useEffect, useState } from 'react';
import { PenLine, Shuffle, Signature } from 'lucide-react';
import { moodOptions, toggle } from '../config/moods';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notifyCreated, notifyError, notifyGuestAction } from '../utils/alerts';
import api from '../utils/api';
import { formatLongDate } from '../utils/hijri';
import { Choices, Field, LabelAction, More } from './FormKit';
import { Modal, ModalFooter, ModalForm } from './Modal';

const GUIDED_QUESTIONS = [
  "What went well today?",
  "What was the hardest decision you made today?",
  "Name three things you are thankful for.",
  "How was your salah today?",
  "What did you finish today?",
  "Who did you spend time with today?",
  "What would make tomorrow easier?",
  "What is your main intention for tomorrow?",
  "What would you do differently today?",
  "What tired you out today?",
  "What did you learn about yourself today?",
  "What did not go to plan today?",
  "What do you often forget to be thankful for?",
  "What are you worried about?",
  "How did you feel today, and why?",
  "What did you learn today?",
  "What did you do for your health today?",
  "When were you patient today?",
  "Which ayah or hadith did you think about today?",
  "What do you need to do first tomorrow?",
  "What did you try for the first time?",
  "How much time did you spend on your phone?",
  "What made you laugh today?",
  "What have you been putting off?",
  "What did you spend money on today? Was it worth it?",
  "What did you enjoy today?",
  "What conversation do you remember from today?",
  "Did you get enough rest?",
  "What did you do today even though you did not feel like it?",
  "What do you want to remember about today?",
];

// Any question but the one that is showing.
const pickQuestion = (current) => {
  const others = GUIDED_QUESTIONS.filter((q) => q !== current);
  return others[Math.floor(Math.random() * others.length)];
};

const EMPTY = { answer: '', moods: [], highlights: '', gratitude: '', tomorrow: '' };

export const GuidedReflectionModal = ({ isOpen, onClose, selectedDate, onSaveSuccess, onWriteByHand }) => {
  const { t, language, name } = useLanguage();
  const { user } = useAuth();
  const [question, setQuestion] = useState(GUIDED_QUESTIONS[0]);
  const [form, setForm] = useState(EMPTY);
  // The entry of this day, when there is one: saving adds to it.
  const [entry, setEntry] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!isOpen) return undefined;
    setForm(EMPTY);
    setEntry(null);
    setQuestion(pickQuestion());
    if (!user) return undefined;

    let current = true;
    api
      .get(`/journal?date=${selectedDate}`)
      .then(({ data }) => {
        const found = data?.[0];
        if (!current || !found) return;
        setEntry(found);
        // What was typed meanwhile stays.
        setForm((f) => ({
          answer: f.answer || found.promptAnswer || '',
          moods: f.moods.length ? f.moods : found.moods || [],
          highlights: f.highlights || found.highlights || '',
          gratitude: f.gratitude || (found.gratitude || []).join('\n'),
          tomorrow: f.tomorrow || found.notesForTomorrow || '',
        }));
        if (found.promptAnswer && found.promptQuestion) setQuestion(found.promptQuestion);
      })
      .catch((err) => console.error('Failed to load the journal entry', err));
    return () => {
      current = false;
    };
  }, [isOpen, selectedDate, user]);

  const gratitude = form.gratitude.split('\n').map((line) => line.trim()).filter(Boolean);
  const isEmpty = !form.answer.trim() && !form.moods.length && !form.highlights.trim() && !gratitude.length && !form.tomorrow.trim();

  const handleSubmit = async () => {
    if (!user) {
      notifyGuestAction();
      onSaveSuccess?.();
      onClose();
      return;
    }
    // Saving writes over the entry of this day. A blank is only sent when it was
    // filled in before, so it can't wipe an entry that failed to load.
    const filled = (value) => (entry || value.length ? value : undefined);
    try {
      await api.post('/journal', {
        date: selectedDate,
        promptQuestion: form.answer.trim() ? question : undefined,
        promptAnswer: filled(form.answer.trim()),
        moods: filled(form.moods),
        highlights: filled(form.highlights),
        gratitude: filled(gratitude),
        notesForTomorrow: filled(form.tomorrow),
      });
      notifyCreated('Journal entry');
      onSaveSuccess?.();
      onClose();
    } catch (err) {
      console.error('Failed to save reflection', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('reflection.guidedReflection', 'Answer a question')} subtitle={formatLongDate(selectedDate, language)} icon={PenLine} size="md">
      <ModalForm onSubmit={handleSubmit}>
        <div className="p-5 rounded-[22px] bg-[var(--tone-indigo-bg)]">
          <p id="guided-question" className="font-heading text-xl font-bold leading-snug text-[var(--tone-indigo-fg)] text-wrap-balance">{name(question)}</p>
          <textarea
            aria-labelledby="guided-question"
            value={form.answer}
            onChange={(e) => set({ answer: e.target.value })}
            placeholder={t('reflection.writeReflectionPrompt')}
            rows={4}
            data-autofocus
            className="textarea-base !bg-surface mt-4 mb-3"
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <LabelAction onClick={() => setQuestion(pickQuestion(question))}>
              <span className="inline-flex items-center gap-1.5">
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                {t('reflection.shufflePrompt')}
              </span>
            </LabelAction>
            <LabelAction onClick={() => onWriteByHand({ question, ...form, gratitude })}>
              <span className="inline-flex items-center gap-1.5">
                <Signature className="w-4 h-4" aria-hidden="true" />
                {t('journal.ink.answer')}
              </span>
            </LabelAction>
          </div>
        </div>

        <Choices label={t('reflection.mood')} optional value={form.moods} onChange={(m) => set({ moods: toggle(form.moods, m) })} options={moodOptions(t)} />

        <More key={entry?._id} open={Boolean(entry && (form.highlights || form.gratitude || form.tomorrow))}>
          <Field label={t('reflection.wins')} optional>
            <textarea value={form.highlights} onChange={(e) => set({ highlights: e.target.value })} placeholder={t('reflection.winsPlaceholder')} rows={2} className="textarea-base" />
          </Field>
          <Field label={t('reflection.gratitude')} optional>
            <textarea value={form.gratitude} onChange={(e) => set({ gratitude: e.target.value })} placeholder={t('reflection.gratitudePlaceholder')} rows={2} className="textarea-base" />
          </Field>
          <Field label={t('reflection.tomorrowPlan')} optional>
            <input type="text" value={form.tomorrow} onChange={(e) => set({ tomorrow: e.target.value })} placeholder={t('reflection.tomorrowPlaceholder')} className="input-base" />
          </Field>
        </More>

        <ModalFooter disabled={isEmpty} />
      </ModalForm>
    </Modal>
  );
};

export default GuidedReflectionModal;
