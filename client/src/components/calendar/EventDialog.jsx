import React, { useState } from 'react';
import { Trash2, Check } from 'lucide-react';
import { Modal } from '../Modal';
import { Button } from '../Button';
import { useLanguage } from '../../context/LanguageContext';
import { canNotify } from '../../utils/notifications';
import { isNativeApp } from '../../utils/platform';
import { addDays, daysBetween, toMinutes, toTime, weekdayOf, weekOf } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { EVENT_COLORS } from './eventStyles';

const REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];
const REMINDERS = [0, 5, 10, 30, 60, 1440];
const ALL_DAY_REMINDERS = [0, 1440];

const isRepeating = (event) => Boolean(event?.repeat && event.repeat !== 'none');

// A new event lasts an hour.
export const newEvent = (date, time) => {
  const end = toMinutes(time) + 60;
  return {
    title: '',
    allDay: false,
    startDate: date,
    startTime: time,
    endDate: addDays(date, Math.floor(end / 1440)),
    endTime: toTime(end % 1440),
    repeat: 'none',
    repeatDays: [],
    repeatUntil: '',
    reminderMinutes: 10,
    color: 'indigo',
    location: '',
    notes: '',
  };
};

const fromOccurrence = ({ event, start, end }) => ({
  ...newEvent(start, event.startTime || '09:00'),
  ...Object.fromEntries(
    ['title', 'allDay', 'repeat', 'repeatDays', 'repeatUntil', 'reminderMinutes', 'color', 'location', 'notes'].map((k) => [k, event[k]])
  ),
  startDate: start,
  endDate: end,
  ...(event.allDay ? {} : { startTime: event.startTime, endTime: event.endTime }),
});

const Field = ({ label, children, className = '' }) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="block text-[13px] font-semibold text-secondary mb-1.5">{label}</span>
    {children}
  </label>
);

// Add, change or delete one event. `occurrence` is the one that was opened, or
// null for a new event, which then starts from `draft`.
export const EventDialog = ({ occurrence, draft, saving, onClose, onSave, onDelete }) => {
  const { t, language } = useLanguage();
  const [form, setForm] = useState(() => (occurrence ? fromOccurrence(occurrence) : draft));
  const [error, setError] = useState('');
  // Which question is showing instead of the form: 'save', 'delete' or none.
  const [asking, setAsking] = useState(null);
  const repeating = isRepeating(occurrence?.event);

  const set = (patch) => {
    setError('');
    setForm((f) => ({ ...f, ...patch }));
  };

  // Moving the start keeps the length; the end moves with it.
  const setStart = (startDate, startTime) => {
    if (!startDate || !startTime) return;
    const length = daysBetween(form.startDate, form.endDate) * 1440 + toMinutes(form.endTime) - toMinutes(form.startTime);
    const end = toMinutes(startTime) + Math.max(0, length);
    const patch = { startDate, startTime, endDate: addDays(startDate, Math.floor(end / 1440)), endTime: toTime(end % 1440) };
    // A weekly event on a single day follows the new date.
    if (form.repeatDays?.length === 1 && form.repeatDays[0] === weekdayOf(form.startDate)) patch.repeatDays = [weekdayOf(startDate)];
    set(patch);
  };

  const setAllDay = (allDay) => {
    const reminderMinutes = form.reminderMinutes == null || form.reminderMinutes === 1440 ? form.reminderMinutes : allDay ? 0 : 10;
    set({ allDay, reminderMinutes });
  };

  const toggleDay = (day) => {
    const days = form.repeatDays.includes(day) ? form.repeatDays.filter((d) => d !== day) : [...form.repeatDays, day].sort();
    if (days.length) set({ repeatDays: days });
  };

  const submit = (e) => {
    e.preventDefault();
    const fields = { ...form, title: form.title.trim(), location: form.location.trim(), notes: form.notes.trim() };
    if (!fields.title) return setError(t('calendar.needTitle'));
    if (fields.allDay) Object.assign(fields, { startTime: '', endTime: '' });
    if (`${fields.endDate}T${fields.endTime}` < `${fields.startDate}T${fields.startTime}`) return setError(t('calendar.endBeforeStart'));
    if (fields.repeat === 'none') Object.assign(fields, { repeatDays: [], repeatUntil: '' });
    if (fields.repeat !== 'weekly') fields.repeatDays = [];
    if (fields.repeatUntil && fields.repeatUntil < fields.startDate) return setError(t('calendar.untilBeforeStart'));
    if (repeating) return setAsking({ fields });
    return onSave(fields, 'all');
  };

  const answer = (scope) => (asking === 'delete' ? onDelete(scope) : onSave(asking.fields, scope));
  // A new repeat pattern cannot apply to a single day.
  const patternChanged =
    asking?.fields &&
    (asking.fields.repeat !== occurrence.event.repeat ||
      asking.fields.repeatUntil !== (occurrence.event.repeatUntil || '') ||
      String(asking.fields.repeatDays) !== String(occurrence.event.repeatDays || []));
  const scopes = repeating ? (patternChanged ? ['following', 'all'] : ['this', 'following', 'all']) : [];

  const title = asking
    ? t(asking === 'delete' ? (repeating ? 'calendar.deleteWhich' : 'calendar.deleteAsk') : 'calendar.saveWhich')
    : t(occurrence ? 'calendar.editEvent' : 'calendar.newEvent');
  const reminders = form.allDay ? ALL_DAY_REMINDERS : REMINDERS;

  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={asking ? occurrence.event.title : undefined} maxWidth="max-w-xl">
      {asking && (
        <div className="flex flex-col gap-2.5">
          {scopes.map((scope) => (
            <Button key={scope} variant={asking === 'delete' ? 'danger' : 'primary'} size="lg" disabled={saving} onClick={() => answer(scope)}>
              {t(`calendar.scope.${scope}`)}
            </Button>
          ))}
          {!repeating && (
            <Button variant="danger" size="lg" loading={saving} onClick={() => answer('all')}>
              {t('common.delete')}
            </Button>
          )}
          <Button variant="outline" size="lg" disabled={saving} onClick={() => setAsking(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

      <form onSubmit={submit} noValidate className={asking ? 'hidden' : 'flex flex-col gap-4'}>
        <Field label={t('calendar.eventTitle')}>
          <input
            type="text"
            className="input-base"
            value={form.title}
            maxLength={200}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={t('calendar.titlePlaceholder')}
            autoFocus={!occurrence}
          />
        </Field>

        <label className="flex items-center justify-between gap-3 min-h-11 cursor-pointer">
          <span className="text-[15px] font-semibold text-primary">{t('calendar.allDay')}</span>
          <input type="checkbox" className="w-5 h-5 accent-[var(--color-accent)] cursor-pointer" checked={form.allDay} onChange={(e) => setAllDay(e.target.checked)} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('calendar.starts')}>
            <input type="date" className="input-base" value={form.startDate} onChange={(e) => setStart(e.target.value, form.startTime)} />
          </Field>
          {!form.allDay && (
            <Field label={t('calendar.startTime')}>
              <input type="time" className="input-base" value={form.startTime} onChange={(e) => setStart(form.startDate, e.target.value)} />
            </Field>
          )}
          <Field label={t('calendar.ends')}>
            <input type="date" className="input-base" value={form.endDate} min={form.startDate} onChange={(e) => e.target.value && set({ endDate: e.target.value })} />
          </Field>
          {!form.allDay && (
            <Field label={t('calendar.endTime')}>
              <input type="time" className="input-base" value={form.endTime} onChange={(e) => e.target.value && set({ endTime: e.target.value })} />
            </Field>
          )}
        </div>

        <div className={`grid gap-3 ${form.repeat === 'none' ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <Field label={t('calendar.repeat')}>
            <select
              className="input-base"
              value={form.repeat}
              onChange={(e) => set({ repeat: e.target.value, repeatDays: e.target.value === 'weekly' ? [weekdayOf(form.startDate)] : [] })}
            >
              {REPEATS.map((r) => <option key={r} value={r}>{t(`calendar.repeatOptions.${r}`)}</option>)}
            </select>
          </Field>
          {form.repeat !== 'none' && (
            <Field label={t('calendar.repeatUntil')}>
              <input type="date" className="input-base" value={form.repeatUntil} min={form.startDate} onChange={(e) => set({ repeatUntil: e.target.value })} />
            </Field>
          )}
        </div>

        {form.repeat === 'weekly' && (
          <div role="group" aria-label={t('calendar.repeatOn')} className="grid grid-cols-7 gap-1.5">
            {weekOf(form.startDate).map((d, day) => {
              const on = form.repeatDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  aria-label={formatDay(d, language, { weekday: 'long' })}
                  onClick={() => toggleDay(day)}
                  className={`h-11 rounded-xl text-[13px] font-bold truncate cursor-pointer transition-colors ${on ? 'bg-accent text-[var(--color-on-accent)]' : 'bg-subtle text-secondary hover:text-primary'}`}
                >
                  {formatDay(d, language, { weekday: 'short' })}
                </button>
              );
            })}
          </div>
        )}

        <div>
          <Field label={t('calendar.reminder')}>
            <select
              className="input-base"
              value={form.reminderMinutes ?? ''}
              onChange={(e) => set({ reminderMinutes: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">{t('calendar.noReminder')}</option>
              {reminders.map((m) => <option key={m} value={m}>{t(`calendar.${form.allDay ? 'allDayReminders' : 'reminders'}.m${m}`)}</option>)}
            </select>
          </Field>
          {!isNativeApp && form.reminderMinutes != null && (
            <p className="mt-1.5 text-[13px] text-muted">{t(canNotify ? 'calendar.reminderHintWeb' : 'calendar.reminderHint')}</p>
          )}
        </div>

        <div role="group" aria-label={t('calendar.color')}>
          <span className="block text-[13px] font-semibold text-secondary mb-1.5">{t('calendar.color')}</span>
          <div className="flex gap-2">
            {Object.entries(EVENT_COLORS).map(([name, value]) => (
              <button
                key={name}
                type="button"
                onClick={() => set({ color: name })}
                aria-pressed={form.color === name}
                aria-label={t(`calendar.colors.${name}`)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer"
                style={{ background: value }}
              >
                {form.color === name && <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>

        <Field label={t('calendar.location')}>
          <input type="text" className="input-base" maxLength={200} value={form.location} onChange={(e) => set({ location: e.target.value })} />
        </Field>
        <Field label={t('common.notes')}>
          <textarea rows={3} maxLength={5000} className="input-base resize-none" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>

        {error && <p role="alert" className="text-sm font-semibold text-[var(--color-danger)]">{error}</p>}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-subtle">
          {occurrence && (
            <Button variant="ghost" icon={Trash2} className="sm:me-auto !text-[var(--color-danger)]" onClick={() => setAsking('delete')}>
              {t('common.delete')}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" loading={saving}>{t('common.save')}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default EventDialog;
