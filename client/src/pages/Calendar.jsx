import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { DayList } from '../components/calendar/DayList';
import { EventDialog, newEvent } from '../components/calendar/EventDialog';
import { MonthView } from '../components/calendar/MonthView';
import { TimeGrid } from '../components/calendar/TimeGrid';
import { colorOf } from '../components/calendar/eventStyles';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import api from '../utils/api';
import { showErrorToast, showInfoToast, showSuccessToast } from '../utils/alerts';
import { addDays, addMonths, isDate, monthGrid, occurrencesBetween, onDay, planDelete, planEdit, weekOf } from '../utils/calendar';
import { getFormattedDate } from '../utils/dateHelpers';
import { CALENDAR_CHANGED } from '../utils/eventReminders';
import { formatDay } from '../utils/eventTime';
import { formatHijri, formatHijriMonths, formatNumber, hijriDay } from '../utils/hijri';

const VIEWS = ['month', 'week', 'day'];
const VIEW_KEY = 'lifeos_calendar_view';
const FULL_DAY = { weekday: 'long', day: 'numeric', month: 'long' };

// Today's next full hour; other days start at 9.
const defaultTime = (date) => {
  if (date !== getFormattedDate()) return '09:00';
  return `${String(Math.min(new Date().getHours() + 1, 23)).padStart(2, '0')}:00`;
};

export const Calendar = ({ selectedDate, setSelectedDate }) => {
  const { user } = useAuth();
  const { t, language, isRTL } = useLanguage();
  const [params, setParams] = useSearchParams();
  const today = getFormattedDate();
  const date = selectedDate || today;

  const [view, setViewState] = useState(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    return VIEWS.includes(saved) ? saved : 'month';
  });
  const setView = (next) => {
    setViewState(next);
    localStorage.setItem(VIEW_KEY, next);
  };

  const month = date.slice(0, 7);
  const grid = useMemo(() => monthGrid(`${month}-01`), [month]);
  const from = grid[0];
  const to = grid[grid.length - 1];
  const { events: saved, loading, failed, reload } = useCalendarEvents(from, to);
  // Guests can try the calendar; nothing is kept.
  const [guestEvents, setGuestEvents] = useState([]);
  const events = user ? saved : guestEvents;
  const occurrences = useMemo(() => occurrencesBetween(events, from, to), [events, from, to]);

  // The open form: { occurrence } to edit, { draft } for a new event.
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const closeDialog = useCallback(() => setDialog(null), []);
  const openEvent = (occurrence) => setDialog({ occurrence });
  const addEvent = (day = date, time = defaultTime(day)) => setDialog({ draft: newEvent(day, time) });

  // Links from the Log sheet (?new=1) and from a tapped reminder (?date=…).
  const wantsNew = params.get('new');
  const wantedDate = params.get('date');
  useEffect(() => {
    if (!wantsNew && !wantedDate) return;
    if (isDate(wantedDate)) setSelectedDate(wantedDate);
    if (wantsNew) setDialog({ draft: newEvent(date, defaultTime(date)) });
    setParams({}, { replace: true });
  }, [wantsNew, wantedDate, date, setParams, setSelectedDate]);

  const applyForGuest = (event, plan) => {
    setGuestEvents((list) => {
      const next = event
        ? list.flatMap((e) => (e._id !== event._id ? [e] : plan.remove ? [] : [{ ...e, ...plan.update }]))
        : [...list];
      if (plan.create) next.push({ skipDates: [], ...plan.create, _id: `guest-${Date.now()}` });
      return next;
    });
  };

  const applyForUser = async (event, plan) => {
    // The new part goes first: if the second step fails it is taken back, so
    // nothing the user had is ever lost.
    const created = plan.create && (await api.post('/calendar/events', plan.create)).data;
    try {
      if (plan.remove) await api.delete(`/calendar/events/${event._id}`);
      else if (plan.update) await api.put(`/calendar/events/${event._id}`, plan.update);
    } catch (err) {
      if (created) await api.delete(`/calendar/events/${created._id}`).catch(() => {});
      throw err;
    }
  };

  const apply = async (event, plan, message, remind) => {
    if (!user) {
      applyForGuest(event, plan);
      closeDialog();
      showInfoToast(t('calendar.guestNotSaved'));
      return true;
    }
    setSaving(true);
    try {
      await applyForUser(event, plan);
      closeDialog();
      showSuccessToast(message);
      // Reloads this page's events and, in the app, sets the phone's reminders.
      window.dispatchEvent(new CustomEvent(CALENDAR_CHANGED, { detail: { remind } }));
      return true;
    } catch (err) {
      console.error('Failed to save the event', err);
      showErrorToast(t('calendar.saveFailed'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (fields, scope) => {
    const { occurrence } = dialog;
    const plan = occurrence ? planEdit(occurrence.event, scope, occurrence.start, fields) : { create: fields };
    const done = await apply(occurrence?.event, plan, t(occurrence ? 'calendar.updated' : 'calendar.added'), fields.reminderMinutes != null);
    if (done) setSelectedDate(fields.startDate);
  };
  const handleDelete = (scope) => {
    const { event, start } = dialog.occurrence;
    return apply(event, planDelete(event, scope, start), t('calendar.deleted'), false);
  };

  const step = (n) =>
    setSelectedDate(view === 'month' ? addMonths(date, n) : addDays(date, view === 'week' ? n * 7 : n));

  const week = weekOf(date);
  const heading =
    view === 'day'
      ? formatDay(date, language, { ...FULL_DAY, weekday: 'short' })
      : formatDay(date, language, { month: 'long', year: 'numeric' });
  const inMonth = grid.filter((d) => d.startsWith(month));
  const hijriHeading =
    view === 'day'
      ? formatHijri(date, language)
      : view === 'week'
        ? formatHijriMonths(week[0], week[6], language)
        : formatHijriMonths(inMonth[0], inMonth[inMonth.length - 1], language);
  const Back = isRTL ? ChevronRight : ChevronLeft;
  const Forward = isRTL ? ChevronLeft : ChevronRight;
  const navButton = 'w-10 sm:w-11 h-11 rounded-xl flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle cursor-pointer transition-colors';

  const dayHeader = (day) => (
    <div className="min-w-0">
      <h2 className="text-lg font-bold text-primary leading-tight">
        {day === today ? `${t('common.today')}, ` : ''}
        {formatDay(day, language, day === today ? { day: 'numeric', month: 'long' } : FULL_DAY)}
      </h2>
      <p className="text-sm text-muted">{formatHijri(day, language)}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-5 animate-fade-in" aria-busy={loading}>
      <div className="flex items-center sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <h1 className="text-[2rem] sm:text-[2.75rem] leading-[1.05] font-extrabold tracking-tight text-primary text-wrap-balance">{heading}</h1>
          <p className="text-base text-muted">{hijriHeading}</p>
        </div>
        <button
          type="button"
          onClick={() => addEvent()}
          aria-label={t('calendar.newEvent')}
          className="shrink-0 h-12 min-w-12 sm:h-11 sm:px-4 rounded-full bg-accent text-[var(--color-on-accent)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--color-accent-hover)] transition-colors"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t('calendar.newEvent')}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center sm:gap-1 bg-surface p-1 rounded-2xl card-shadow">
          <button type="button" onClick={() => step(-1)} className={navButton} aria-label={t(`calendar.previous.${view}`)}>
            <Back className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className="h-11 px-3 rounded-xl text-sm font-bold text-accent hover:bg-subtle cursor-pointer"
          >
            {t('common.today')}
          </button>
          <button type="button" onClick={() => step(1)} className={navButton} aria-label={t(`calendar.next.${view}`)}>
            <Forward className="w-5 h-5" />
          </button>
        </div>
        <div role="group" aria-label={t('calendar.view')} className="flex items-center sm:gap-1 bg-surface p-1 rounded-2xl card-shadow">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`h-11 px-3 sm:px-4 rounded-xl text-sm cursor-pointer transition-colors ${
                view === v ? 'bg-accent text-[var(--color-on-accent)] font-bold' : 'text-secondary font-semibold hover:text-primary hover:bg-subtle'
              }`}
            >
              {t(`calendar.views.${v}`)}
            </button>
          ))}
        </div>
      </div>

      {failed && user && <LoadErrorNotice onRetry={reload} />}

      {view === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-4 items-start">
          <section className="bg-surface rounded-[24px] card-shadow p-2.5 sm:p-5 min-w-0">
            <MonthView date={date} today={today} occurrences={occurrences} onSelect={setSelectedDate} onOpen={openEvent} />
          </section>
          <section className="bg-surface rounded-[24px] card-shadow p-4 sm:p-5 flex flex-col gap-3">
            {dayHeader(date)}
            <DayList occurrences={occurrences} date={date} onOpen={openEvent} />
          </section>
        </div>
      )}

      {view === 'week' && (
        <>
          {/* Seven columns don't fit a phone, so it lists the days instead. */}
          <section className="hidden md:block bg-surface rounded-[24px] card-shadow p-4">
            <TimeGrid days={week} today={today} occurrences={occurrences} onOpen={openEvent} onAdd={addEvent} onSelectDay={(d) => { setSelectedDate(d); setView('day'); }} />
          </section>
          <div className="md:hidden flex flex-col gap-3">
            {week.map((day) => (
              <section key={day} className="bg-surface rounded-[24px] card-shadow p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  {dayHeader(day)}
                  <button
                    type="button"
                    onClick={() => addEvent(day)}
                    aria-label={`${t('calendar.newEvent')}: ${formatDay(day, language, FULL_DAY)}`}
                    className="w-11 h-11 rounded-xl bg-subtle text-accent flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <DayList occurrences={occurrences} date={day} onOpen={openEvent} />
              </section>
            ))}
          </div>
        </>
      )}

      {view === 'day' && (
        <section className="bg-surface rounded-[24px] card-shadow p-3 sm:p-4 flex flex-col gap-3">
          <div className="grid grid-cols-7 gap-1">
            {week.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDate(day)}
                aria-pressed={day === date}
                aria-label={`${formatDay(day, language, FULL_DAY)}, ${formatHijri(day, language)}`}
                className={`min-w-0 h-[5.25rem] rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  day === date ? 'bg-accent text-[var(--color-on-accent)]' : day === today ? 'bg-subtle text-accent' : 'text-primary hover:bg-subtle'
                }`}
              >
                <span className="text-xs font-semibold truncate max-w-full">{formatDay(day, language, { weekday: 'short' })}</span>
                <span className="text-lg leading-tight font-bold">{formatNumber(Number(day.slice(8)), language)}</span>
                <span className="text-xs leading-none font-medium opacity-80">{hijriDay(day, language)?.label}</span>
                <span className="flex gap-0.5 h-1.5" aria-hidden="true">
                  {onDay(occurrences, day).slice(0, 3).map((o) => (
                    <span key={o.key} className="w-1.5 h-1.5 rounded-full" style={{ background: day === date ? 'currentColor' : colorOf(o.event) }} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <TimeGrid days={[date]} today={today} occurrences={occurrences} onOpen={openEvent} onAdd={addEvent} onSelectDay={setSelectedDate} />
        </section>
      )}

      {view !== 'month' && <p className={`text-[13px] text-muted ${view === 'week' ? 'hidden md:block' : ''}`}>{t('calendar.gridHint')}</p>}

      {dialog && (
        <EventDialog
          occurrence={dialog.occurrence || null}
          draft={dialog.draft}
          saving={saving}
          onClose={closeDialog}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
};

export default Calendar;
