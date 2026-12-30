import React, { useState } from 'react';
import { CalendarDays, Check, Pencil, Trash2 } from 'lucide-react';
import { DateInput } from '../DateInput';
import { Choices, Field, FormError, More } from '../FormKit';
import { Modal, ModalFooter, ModalForm } from '../Modal';
import { Button } from '../Button';
import { comma } from '../../utils/locale';
import { useLanguage } from '../../context/LanguageContext';
import { canNotify } from '../../utils/notifications';
import { isNativeApp } from '../../utils/platform';
import { addDays, daysBetween, isOver, toMinutes, toTime, weekdayOf, weekOf } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { EVENT_COLORS } from './eventStyles';
import { EventDetails } from './EventDetails';
import { PickerInput } from '../LocalInputs';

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

// Shows one event, and adds, changes or deletes it. `occurrence` is the one that
// was opened, or null for a new event, which then starts from `draft`. `note` says what to check.
export const EventDialog = ({ occurrence, draft, note, saving, onClose, onSave, onDelete, onDone }) => {
  const { t, language } = useLanguage();
  const [form, setForm] = useState(() => (occurrence ? fromOccurrence(occurrence) : draft));
  const [error, setError] = useState('');
  // Which question is showing instead of the form: 'save', 'delete' or none.
  const [asking, setAsking] = useState(null);
  // An event opens to be read; the form comes with the Edit button.
  const [editing, setEditing] = useState(!occurrence);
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

  // A weekly event needs at least one day.
  const toggleDay = (day) => {
    const days = form.repeatDays.includes(day) ? form.repeatDays.filter((d) => d !== day) : [...form.repeatDays, day].sort();
    if (days.length) set({ repeatDays: days });
  };

  const submit = () => {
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
    : !editing
      ? occurrence.event.title
      : t(occurrence ? 'calendar.editEvent' : 'calendar.newEvent');
  const reminders = form.allDay ? ALL_DAY_REMINDERS : REMINDERS;

  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={asking ? occurrence.event.title : undefined} icon={asking === 'delete' ? Trash2 : CalendarDays} tone={asking === 'delete' ? 'coral' : 'indigo'} size="md">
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
          <Button variant="ghost" size="lg" disabled={saving} onClick={() => setAsking(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

      {!asking && !editing && (
        <div className="flex flex-col gap-6">
          <EventDetails occurrence={occurrence} />
          {isOver(occurrence) && (
            <Button size="lg" icon={Check} loading={saving} onClick={() => onDone(occurrence)}>
              {t('calendar.markDone')}
            </Button>
          )}
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="lg" icon={Trash2} className="!text-[var(--color-danger)] !px-3" onClick={() => setAsking('delete')}>
              {t('common.delete')}
            </Button>
            <Button size="lg" variant={isOver(occurrence) ? 'secondary' : 'primary'} icon={Pencil} className="flex-1" onClick={() => setEditing(true)}>
              {t('common.edit')}
            </Button>
          </div>
        </div>
      )}

      {!asking && editing && (
        <ModalForm onSubmit={submit} noValidate>
          {note && <p className="rounded-2xl bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] text-sm font-medium px-4 py-3">{note}</p>}
          <Field label={t('calendar.eventTitle')}>
            <input
              type="text"
              className="input-base"
              value={form.title}
              maxLength={200}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={t('calendar.titlePlaceholder')}
              data-autofocus={occurrence ? undefined : ''}
            />
          </Field>

          <div className="rounded-[20px] bg-subtle p-4 flex flex-col gap-4 [&_.input-base]:bg-surface">
            <label className="flex items-center justify-between gap-3 min-h-6 cursor-pointer">
              <span className="text-[15px] font-semibold text-primary">{t('calendar.allDay')}</span>
              <input type="checkbox" className="w-6 h-6 accent-[var(--color-accent)] cursor-pointer" checked={form.allDay} onChange={(e) => setAllDay(e.target.checked)} />
            </label>
            <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-x-2.5 gap-y-3">
              <DateInput label={t('calendar.starts')} value={form.startDate} onChange={(v) => setStart(v, form.startTime)} quickToday={false} />
              {!form.allDay && (
                <Field label={t('calendar.startTime')}>
                  <PickerInput type="time" className="input-base" value={form.startTime} onChange={(e) => setStart(form.startDate, e.target.value)} />
                </Field>
              )}
              <DateInput label={t('calendar.ends')} value={form.endDate} min={form.startDate} onChange={(v) => v && set({ endDate: v })} quickToday={false} />
              {!form.allDay && (
                <Field label={t('calendar.endTime')}>
                  <PickerInput type="time" className="input-base" value={form.endTime} onChange={(e) => e.target.value && set({ endTime: e.target.value })} />
                </Field>
              )}
            </div>
          </div>

          <div className={`grid gap-3 ${form.repeat === 'none' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            <Field label={t('calendar.repeat')}>
              <select
                className="select-base"
                value={form.repeat}
                onChange={(e) => set({ repeat: e.target.value, repeatDays: e.target.value === 'weekly' ? [weekdayOf(form.startDate)] : [] })}
              >
                {REPEATS.map((r) => <option key={r} value={r}>{t(`calendar.repeatOptions.${r}`)}</option>)}
              </select>
            </Field>
            {form.repeat !== 'none' && (
              <DateInput label={t('calendar.repeatUntil')} optional value={form.repeatUntil} min={form.startDate} onChange={(v) => set({ repeatUntil: v })} quickToday={false} />
            )}
          </div>

          {form.repeat === 'weekly' && (
            <Choices
              label={t('calendar.repeatOn')}
              as="segment"
              value={form.repeatDays}
              onChange={toggleDay}
              options={weekOf(form.startDate).map((d, day) => ({
                value: day,
                label: <span className="truncate text-[13px]">{formatDay(d, language, { weekday: 'short' })}</span>,
                title: formatDay(d, language, { weekday: 'long' }),
              }))}
            />
          )}

          <Field
            label={t('calendar.reminder')}
            hint={!isNativeApp && form.reminderMinutes != null ? t(canNotify ? 'calendar.reminderHintWeb' : 'calendar.reminderHint') : undefined}
          >
            <select
              className="select-base"
              value={form.reminderMinutes ?? ''}
              onChange={(e) => set({ reminderMinutes: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">{t('calendar.noReminder')}</option>
              {reminders.map((m) => <option key={m} value={m}>{t(`calendar.${form.allDay ? 'allDayReminders' : 'reminders'}.m${m}`)}</option>)}
            </select>
          </Field>

          <div role="group" aria-label={t('calendar.color')}>
            <span className="block text-sm font-semibold text-secondary mb-1.5">{t('calendar.color')}</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(EVENT_COLORS).map(([name, value]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => set({ color: name })}
                  aria-pressed={form.color === name}
                  aria-label={t(`calendar.colors.${name}`)}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  style={{ background: value }}
                >
                  {form.color === name && <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </div>

          <More label={`${t('calendar.location')}${comma(language)}${t('common.notes').toLowerCase()}`} open={Boolean(form.location || form.notes)}>
            <Field label={t('calendar.location')} optional>
              <input type="text" className="input-base" maxLength={200} value={form.location} onChange={(e) => set({ location: e.target.value })} />
            </Field>
            <Field label={t('common.notes')} optional>
              <textarea rows={3} maxLength={5000} className="textarea-base" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
            </Field>
          </More>

          <FormError>{error}</FormError>

          <ModalFooter
            loading={saving}
            start={occurrence && (
              <Button variant="ghost" size="lg" icon={Trash2} className="!text-[var(--color-danger)] !px-3" disabled={saving} onClick={() => setAsking('delete')}>
                {t('common.delete')}
              </Button>
            )}
          />
        </ModalForm>
      )}
    </Modal>
  );
};

export default EventDialog;
