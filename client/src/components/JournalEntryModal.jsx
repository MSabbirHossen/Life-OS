import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Shuffle, Signature, X } from 'lucide-react';
import { moodOptions, toggle } from '../config/moods';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useBackSwipeGuard } from '../hooks/useBackSwipeGuard';
import { notifyCreated, notifyError, notifyGuestAction, notifyUpdated } from '../utils/alerts';
import api from '../utils/api';
import { formatLongDate } from '../utils/hijri';
import { otherQuestion, stepOf } from '../utils/journalQuestions';
import { pill } from './bentoStyles';
import { DateInput } from './DateInput';
import { Choices, Field, LabelAction, More } from './FormKit';
import { InkPad } from './InkPad';
import { InkLoadFailed, InkPreview, loadInk } from './InkPreview';
import { Logo } from './Logo';
import { Modal, ModalFooter, ModalForm } from './Modal';

const formOf = (entry, date, question) => ({
  date: entry?.date || date,
  summary: entry?.summary || '',
  moods: entry?.moods || [],
  highlights: entry?.highlights || '',
  problemsFaced: entry?.problemsFaced || '',
  gratitude: entry?.gratitude?.length ? entry.gratitude : [''],
  notesForTomorrow: entry?.notesForTomorrow || '',
  promptAnswer: entry?.promptAnswer || '',
  promptQuestion: question,
});

// The one form for a day in the journal. `request` opens it, null closes it:
// - `date`: the day to write about
// - `entry`: its entry, or null when it has none; left out, it is looked up
// - `question`: the question to answer
// - `start`: 'text', 'question' or 'ink' (by hand), with `inkQuestion` when the
//   question goes on the page
export const JournalEntryModal = ({ request, onClose, onSaved }) => {
  const { t, language, num, name } = useLanguage();
  const { user } = useAuth();
  const isOpen = Boolean(request);
  // The request the form below was filled in for. Until then it shows a loader.
  const [shown, setShown] = useState(null);
  const ready = isOpen && shown === request;
  const start = shown?.start;
  const [entry, setEntry] = useState(null);
  const [form, setForm] = useState(() => formOf(null, '', ''));
  const set = (patch) => setForm((now) => ({ ...now, ...patch }));

  // Handwriting: null while it loads, and only sent when it was changed.
  const [ink, setInk] = useState('');
  const [inkChanged, setInkChanged] = useState(false);
  const [inkFailed, setInkFailed] = useState(false);
  const [isPadOpen, setIsPadOpen] = useState(false);
  const [padQuestion, setPadQuestion] = useState('');
  const inkRef = useRef(null);
  const inkFor = useRef(null); // The entry the form is showing.
  const textRef = useRef(null);
  const gratitudeRef = useRef(null);
  useBackSwipeGuard(isOpen);

  const showInk = async (of) => {
    inkFor.current = of;
    setInkChanged(false);
    setInkFailed(false);
    setInk(of?.hasInk ? null : '');
    if (!of?.hasInk) return;
    try {
      const saved = await loadInk(of);
      if (inkFor.current === of) setInk(saved);
    } catch (err) {
      console.error('Failed to load handwriting', err);
      if (inkFor.current === of) setInkFailed(true);
    }
  };

  // The question is printed on the page in the language it was read in.
  const openPad = (question) => {
    setPadQuestion(question ? name(question) : '');
    setIsPadOpen(true);
  };

  useEffect(() => {
    if (!request) return undefined;
    let current = true;
    const show = (found) => {
      if (!current) return;
      const asked = request.question || otherQuestion();
      // A written answer keeps the question it belongs to.
      const keep = found?.promptAnswer || request.start === 'text';
      setEntry(found);
      setForm(formOf(found, request.date, (keep && found?.promptQuestion) || asked));
      showInk(found);
      setShown(request);
      if (request.start === 'ink') openPad(request.inkQuestion);
    };
    setIsPadOpen(false);
    if (request.entry !== undefined || !user) {
      show(request.entry || null);
    } else {
      api
        .get(`/journal?date=${request.date}`)
        .then(({ data }) => show(data?.[0] || null))
        .catch((err) => {
          // Written as a new entry: saving leaves out blanks, so nothing is lost.
          console.error('Failed to load the journal entry', err);
          show(null);
        });
    }
    return () => {
      current = false;
    };
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

  // The modal has already given out the focus when the form comes a moment later.
  useEffect(() => {
    if (ready && !isPadOpen && window.matchMedia('(pointer: fine)').matches) textRef.current?.focus({ preventScroll: true });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const close = () => {
    setIsPadOpen(false);
    onClose();
  };

  // Adds a row and moves there, unless the last one is still empty.
  const addGratitude = () => {
    if (form.gratitude[form.gratitude.length - 1]?.trim()) set({ gratitude: [...form.gratitude, ''] });
    setTimeout(() => [...gratitudeRef.current.querySelectorAll('input')].pop()?.focus());
  };
  const removeGratitude = (index) => {
    const rest = form.gratitude.filter((_, i) => i !== index);
    set({ gratitude: rest.length ? rest : [''] });
  };

  const { date, promptQuestion, ...written } = form;
  const isEmpty = ink === '' && !Object.values(written).flat().some((text) => text.trim());

  const save = async () => {
    const payload = {
      ...form,
      gratitude: form.gratitude.filter((g) => g.trim()),
      ...(inkChanged ? { ink } : {}),
    };

    if (!user) {
      onSaved?.({
        _id: entry?._id || `guest-journal-${Date.now()}`,
        ...payload,
        ink: ink || '',
        hasInk: Boolean(ink),
        createdAt: new Date().toISOString(),
      });
      notifyGuestAction();
      close();
      return;
    }

    try {
      const { data } = entry
        ? await api.put(`/journal/${entry._id}`, payload)
        // The chosen day may already have an entry. Blanks are left out, so they
        // don't erase what is in it.
        : await api.post('/journal', Object.fromEntries(Object.entries(payload).filter(([, value]) => value.length > 0)));
      // A server without this feature drops handwriting and says nothing.
      if (inkChanged && ink && !data?.hasInk) {
        notifyError(null, t('journal.ink.notSaved'));
        return;
      }
      if (entry) notifyUpdated('Journal entry');
      else notifyCreated('Journal entry');
      onSaved?.(data);
      close();
    } catch (err) {
      console.error('Failed to save journal entry', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const day = ready ? date : request?.date;
  const questionFirst = start === 'question';
  // The plan for tomorrow belongs to the question when that ends with one.
  const step = stepOf(promptQuestion);
  const questionPart = (
    <div className={`${questionFirst ? 'p-5' : 'p-4'} rounded-[22px] bg-[var(--tone-indigo-bg)]`}>
      <p id="journal-question" className={`font-heading ${questionFirst ? 'text-xl' : 'text-lg'} font-bold leading-snug text-[var(--tone-indigo-fg)] text-wrap-balance`}>
        {name(promptQuestion)}
      </p>
      <textarea
        ref={questionFirst ? textRef : undefined}
        rows={questionFirst ? 4 : 2}
        aria-labelledby="journal-question"
        placeholder={t('reflection.writeReflectionPrompt')}
        value={form.promptAnswer}
        onChange={(e) => set({ promptAnswer: e.target.value })}
        className="textarea-base !bg-surface mt-3 mb-2"
      />
      {step && (
        <Field label={name(step)} optional className="mb-3">
          <textarea rows={2} placeholder={t('journal.stepPlaceholder')} value={form.notesForTomorrow} onChange={(e) => set({ notesForTomorrow: e.target.value })} className="textarea-base !bg-surface" />
        </Field>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <LabelAction onClick={() => set({ promptQuestion: otherQuestion(promptQuestion) })}>
          <span className="inline-flex items-center gap-1.5">
            <Shuffle className="w-4 h-4" aria-hidden="true" />
            {t('reflection.shufflePrompt')}
          </span>
        </LabelAction>
        {ink !== null && (
          <LabelAction onClick={() => openPad(promptQuestion)}>
            <span className="inline-flex items-center gap-1.5">
              <Signature className="w-4 h-4" aria-hidden="true" />
              {t('journal.ink.answer')}
            </span>
          </LabelAction>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={close}
        title={t(entry ? 'reflection.editEntry' : 'reflection.newEntry')}
        subtitle={day && formatLongDate(day, language)}
        icon={BookOpen}
        size="md"
      >
        {!ready ? (
          <div className="py-12 flex justify-center"><Logo size="sm" loading /></div>
        ) : (
          <ModalForm onSubmit={save}>
            {!entry && !questionFirst && <DateInput value={date} onChange={(d) => set({ date: d })} required />}

            {questionFirst && questionPart}

            <Field label={t('form.howWasToday')} optional>
              <textarea ref={questionFirst ? undefined : textRef} rows={questionFirst ? 2 : 4} value={form.summary} onChange={(e) => set({ summary: e.target.value })} className="textarea-base" />
            </Field>

            <div ref={inkRef} role="group" aria-labelledby="ink-label">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span id="ink-label" className="text-sm font-semibold text-secondary">
                  {t('journal.ink.title')} <span className="font-normal text-muted">({t('form.optional')})</span>
                </span>
                {ink && <LabelAction onClick={() => changeInk('')}>{t('journal.ink.remove')}</LabelAction>}
              </div>
              {inkFailed ? (
                <InkLoadFailed onRetry={() => showInk(entry)} />
              ) : ink === null ? (
                <Logo size="xs" loading />
              ) : (
                <>
                  {ink && (
                    <div className="mb-2 p-2 rounded-[14px] border border-theme">
                      <InkPreview ink={ink} label={t('journal.ink.label').replace('{date}', formatLongDate(date, language))} maxHeight={220} />
                    </div>
                  )}
                  <button type="button" onClick={() => openPad()} className={`${pill.base} ${pill.subtle} w-full justify-center`}>
                    <Signature className="w-4 h-4" aria-hidden="true" />
                    {t(ink ? 'journal.ink.more' : 'journal.ink.write')}
                  </button>
                </>
              )}
            </div>

            <Choices label={t('reflection.mood')} optional value={form.moods} onChange={(m) => set({ moods: toggle(form.moods, m) })} options={moodOptions(t)} />

            {!questionFirst && questionPart}

            <div role="group" aria-labelledby="gratitude-label" ref={gratitudeRef}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span id="gratitude-label" className="text-sm font-semibold text-secondary">
                  {t('reflection.gratitudeList')} <span className="font-normal text-muted">({t('form.optional')})</span>
                </span>
                <LabelAction onClick={addGratitude}>{t('reflection.addBlessing')}</LabelAction>
              </div>
              <div className="flex flex-col gap-2">
                {form.gratitude.map((g, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label={`${t('reflection.gratitudeList')} ${num(idx + 1)}`}
                      placeholder={t('reflection.appreciatePlaceholder')}
                      value={g}
                      onChange={(e) => set({ gratitude: form.gratitude.map((old, i) => (i === idx ? e.target.value : old)) })}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        addGratitude();
                      }}
                      className="input-base"
                    />
                    {form.gratitude.length > 1 && (
                      <button type="button" onClick={() => removeGratitude(idx)} className="icon-btn icon-btn-danger" aria-label={`${t('form.remove')} ${num(idx + 1)}`}>
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <More open={Boolean(entry?.highlights || entry?.problemsFaced || (!step && entry?.notesForTomorrow))}>
              <Field label={t('reflection.wins')} optional>
                <textarea rows={2} placeholder={t('reflection.winsPlaceholder')} value={form.highlights} onChange={(e) => set({ highlights: e.target.value })} className="textarea-base" />
              </Field>
              <Field label={t('reflection.obstacles')} optional>
                <textarea rows={2} placeholder={t('reflection.obstaclesPlaceholder')} value={form.problemsFaced} onChange={(e) => set({ problemsFaced: e.target.value })} className="textarea-base" />
              </Field>
              {!step && (
                <Field label={t('reflection.tomorrowPlan')} optional>
                  <input type="text" placeholder={t('reflection.tomorrowPlaceholder')} value={form.notesForTomorrow} onChange={(e) => set({ notesForTomorrow: e.target.value })} className="input-base" />
                </Field>
              )}
            </More>

            <ModalFooter disabled={isEmpty} submitLabel={entry ? t('settings.saveChanges') : undefined} />
          </ModalForm>
        )}
      </Modal>

      {/* After the form, so that it opens on top of it. */}
      {isOpen && isPadOpen && ink !== null && <InkPad ink={ink} question={padQuestion} onDone={closePad} />}
    </>
  );
};

export default JournalEntryModal;
