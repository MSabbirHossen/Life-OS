import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarSync, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { DayList } from '../components/calendar/DayList';
import { EventDialog, newEvent } from '../components/calendar/EventDialog';
import { ImportDialog } from '../components/calendar/ImportDialog';
import { ListView } from '../components/calendar/ListView';
import { MonthPicker } from '../components/calendar/MonthPicker';
import { MonthView } from '../components/calendar/MonthView';
import { TimeGrid } from '../components/calendar/TimeGrid';
import { eventVars } from '../components/calendar/eventStyles';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useSwipe } from '../hooks/useSwipe';
import api from '../utils/api';
import { notifyError, notifyGuestAction, showLoginRequired, showSuccessToast } from '../utils/alerts';
import { addDays, addMonths, isDate, monthGrid, occurrencesBetween, onDay, planDelete, planDone, planEdit, weekOf } from '../utils/calendar';
import { getFormattedDate } from '../utils/dateHelpers';
import { CALENDAR_CHANGED } from '../utils/eventReminders';
import { formatDay } from '../utils/eventTime';
import { canImportGoogle } from '../utils/googleAccess';
import { formatHijri, formatHijriMonths, formatNumber, hijriDay } from '../utils/hijri';

const VIEWS = ['month', 'week', 'day', 'list'];
// The current month's list goes on for at least this many days.
const LIST_DAYS = 30;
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

  const wide = useMediaQuery('(min-width: 768px)');
  const [savedView, setViewState] = useState(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    return VIEWS.includes(saved) ? saved : 'month';
  });
  // Seven columns of hours don't fit a phone. Its day view has the week on top.
  const views = wide ? VIEWS : VIEWS.filter((v) => v !== 'week');
  const view = views.includes(savedView) ? savedView : 'day';
  const setView = (next) => {
    setViewState(next);
    localStorage.setItem(VIEW_KEY, next);
  };

  const month = date.slice(0, 7);
  const grid = useMemo(() => monthGrid(`${month}-01`), [month]);
  const from = grid[0];
  const inMonth = grid.filter((d) => d.startsWith(month));
  const monthEnd = inMonth[inMonth.length - 1];
  const listEnd = month === today.slice(0, 7) && addDays(today, LIST_DAYS) > monthEnd ? addDays(today, LIST_DAYS) : monthEnd;
  const gridEnd = grid[grid.length - 1];
  const to = listEnd > gridEnd ? listEnd : gridEnd;
  const { events: saved, loading, failed, reload } = useCalendarEvents(from, to);
  // Guests can try the calendar; nothing is kept.
  const [guestEvents, setGuestEvents] = useState([]);
  const events = user ? saved : guestEvents;
  const occurrences = useMemo(() => occurrencesBetween(events, from, to), [events, from, to]);

  // The open form: { occurrence } to edit, { draft } for a new event.
  const [dialog, setDialog] = useState(null);
  const [importing, setImporting] = useState(false);
  const [picking, setPicking] = useState(false);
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

  // An event another app handed over (NativeShell): shown in the form, not yet saved.
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!state?.draft) return;
    const { lostRepeat, ...given } = state.draft;
    const day = given.startDate || date;
    setSelectedDate(day);
    setDialog({
      id: Date.now(),
      draft: { ...newEvent(day, given.startTime || defaultTime(day)), ...given, reminderMinutes: given.allDay ? 0 : 10 },
      note: [lostRepeat && t('calendar.outside.lostRepeat'), state.count > 1 && t('calendar.outside.onlyFirst')].filter(Boolean).join(' '),
    });
    navigate(pathname, { replace: true, state: null });
  }, [state, pathname, date, navigate, setSelectedDate, t]);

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

  const apply = async (event, plan, message, remind, send = () => applyForUser(event, plan)) => {
    if (!user) {
      applyForGuest(event, plan);
      closeDialog();
      notifyGuestAction();
      return true;
    }
    setSaving(true);
    try {
      await send();
      closeDialog();
      showSuccessToast(message);
      // Reloads this page's events and, in the app, sets the phone's reminders.
      window.dispatchEvent(new CustomEvent(CALENDAR_CHANGED, { detail: { remind } }));
      return true;
    } catch (err) {
      console.error('Failed to save the event', err);
      notifyError(err, t('calendar.saveFailed'));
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

  const handleDone = ({ event, start }) => {
    if (saving) return;
    apply(event, planDone(event, start), t('calendar.markedDone'), false, () => api.post(`/calendar/events/${event._id}/done`, { date: start }));
  };

  const step = (n) =>
    setSelectedDate(view === 'month' || view === 'list' ? addMonths(date, n) : addDays(date, view === 'week' ? n * 7 : n));

  const swipe = useSwipe(step, isRTL);

  const week = weekOf(date);
  const heading =
    view === 'day'
      ? formatDay(date, language, { ...FULL_DAY, weekday: 'short' })
      : formatDay(date, language, { month: 'long', year: 'numeric' });
  const hijriHeading =
    view === 'day'
      ? formatHijri(date, language)
      : view === 'week'
        ? formatHijriMonths(week[0], week[6], language)
        : formatHijriMonths(inMonth[0], monthEnd, language);
  const Back = isRTL ? ChevronRight : ChevronLeft;
  const Forward = isRTL ? ChevronLeft : ChevronRight;
  const navButton = 'w-11 h-11 rounded-xl flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle cursor-pointer transition-colors';

  const viewButtons = (
    <div role="group" aria-label={t('calendar.view')} className="flex flex-1 md:flex-none items-center gap-1 bg-surface p-1 rounded-2xl card-shadow">
      {views.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => setView(v)}
          className={`flex-1 md:flex-none h-10 px-1 md:px-3 lg:px-4 rounded-xl text-sm cursor-pointer transition-colors ${
            view === v ? 'bg-accent text-[var(--color-on-accent)] font-bold' : 'text-secondary font-semibold hover:text-primary hover:bg-subtle'
          }`}
        >
          {t(`calendar.views.${v}`)}
        </button>
      ))}
    </div>
  );

  const importButton = canImportGoogle && (
    <button
      type="button"
      onClick={() => (user ? setImporting(true) : showLoginRequired())}
      aria-label={t('calendar.google.title')}
      title={t('calendar.google.title')}
      className="shrink-0 w-12 h-12 rounded-2xl bg-surface card-shadow text-secondary hover:text-primary flex items-center justify-center cursor-pointer transition-colors"
    >
      <CalendarSync className="w-5 h-5" aria-hidden="true" />
    </button>
  );

  const addButton = (
    <button
      type="button"
      onClick={() => addEvent()}
      aria-label={t('calendar.newEvent')}
      className="shrink-0 w-12 h-12 lg:w-auto lg:px-5 rounded-2xl lg:rounded-full bg-accent text-[var(--color-on-accent)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--color-accent-hover)] transition-colors"
    >
      <Plus className="w-5 h-5" aria-hidden="true" />
      <span className="hidden lg:inline">{t('calendar.newEvent')}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4 md:gap-5 animate-fade-in" aria-busy={loading}>
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <h1>
              <button
                type="button"
                onClick={() => setPicking(true)}
                title={t('calendar.chooseMonth')}
                className="max-w-full flex items-center gap-1.5 rounded-xl text-start text-[1.375rem] md:text-[2rem] leading-tight font-extrabold tracking-tight text-primary hover:text-accent cursor-pointer transition-colors"
              >
                <span className="min-w-0">{heading}</span>
                <ChevronDown className="w-5 h-5 shrink-0 text-muted" aria-hidden="true" />
              </button>
            </h1>
            <p className="text-sm md:text-base text-muted">{hijriHeading}</p>
          </div>
          <div className="flex items-center shrink-0 md:ms-4">
            {/* Today's date, as on the page of a desk calendar. */}
            <button type="button" onClick={() => setSelectedDate(today)} className={navButton} aria-label={t('common.today')} title={t('common.today')}>
              <span
                className={`w-7 h-7 rounded-[8px] border-2 border-t-[5px] flex items-center justify-center text-xs leading-none font-extrabold ${
                  date === today ? 'border-current opacity-50' : 'border-accent text-accent'
                }`}
                aria-hidden="true"
              >
                {formatNumber(Number(today.slice(8)), language)}
              </span>
            </button>
            <button type="button" onClick={() => step(-1)} className={navButton} aria-label={t(`calendar.previous.${view}`)}>
              <Back className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => step(1)} className={navButton} aria-label={t(`calendar.next.${view}`)}>
              <Forward className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {viewButtons}
          {importButton}
          {addButton}
        </div>
      </div>

      {failed && user && <LoadErrorNotice onRetry={reload} />}

      {view === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-4 items-start">
          <section className="bg-surface rounded-[24px] card-shadow p-2.5 md:px-0 md:pb-0 md:pt-4 md:overflow-hidden min-w-0" {...swipe}>
            <MonthView date={date} today={today} occurrences={occurrences} wide={wide} onSelect={setSelectedDate} onOpen={openEvent} />
          </section>
          <section className="lg:sticky lg:top-24 md:bg-surface md:rounded-[24px] md:card-shadow md:p-5 flex flex-col gap-3">
            <div className="px-1 md:px-0">
              <h2 className="text-lg font-bold text-primary leading-tight">
                {date === today ? `${t('common.today')}, ` : ''}
                {formatDay(date, language, date === today ? { day: 'numeric', month: 'long' } : FULL_DAY)}
              </h2>
              <p className="text-sm text-muted">{formatHijri(date, language)}</p>
            </div>
            <DayList occurrences={occurrences} date={date} onOpen={openEvent} onAdd={addEvent} onDone={handleDone} />
          </section>
        </div>
      )}

      {view === 'week' && (
        <section className="bg-surface rounded-[24px] card-shadow p-4">
          <TimeGrid days={week} today={today} occurrences={occurrences} onOpen={openEvent} onAdd={addEvent} onSelectDay={(d) => { setSelectedDate(d); setView('day'); }} />
        </section>
      )}

      {view === 'day' && (
        <section className="bg-surface rounded-[24px] card-shadow p-2.5 md:p-4 flex flex-col gap-3" {...swipe}>
          <div className="grid grid-cols-7 gap-1">
            {week.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDate(day)}
                aria-pressed={day === date}
                aria-current={day === today ? 'date' : undefined}
                aria-label={`${formatDay(day, language, FULL_DAY)}, ${formatHijri(day, language)}`}
                className={`min-w-0 h-[4.75rem] rounded-2xl flex flex-col items-center justify-center gap-[3px] cursor-pointer transition-colors ${
                  day === date ? 'bg-accent text-[var(--color-on-accent)]' : day === today ? 'bg-[var(--color-accent-light)] text-accent' : 'text-primary hover:bg-subtle'
                }`}
              >
                <span className="text-xs leading-tight font-semibold truncate max-w-full">{formatDay(day, language, { weekday: 'short' })}</span>
                <span className="text-lg leading-none font-bold">{formatNumber(Number(day.slice(8)), language)}</span>
                <span className="text-[11px] leading-none font-medium opacity-80">{hijriDay(day, language)?.label}</span>
                <span className="flex gap-0.5 h-1.5" aria-hidden="true">
                  {onDay(occurrences, day).slice(0, 3).map((o) => (
                    <span key={o.key} className="event-line w-1.5 h-1.5 rounded-full" style={day === date ? { background: 'currentColor' } : eventVars(o.event)} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <TimeGrid days={[date]} today={today} occurrences={occurrences} onOpen={openEvent} onAdd={addEvent} onSelectDay={setSelectedDate} />
        </section>
      )}

      {view === 'list' && (
        <ListView key={month} from={`${month}-01`} to={listEnd} today={today} occurrences={occurrences} onOpen={openEvent} onAdd={addEvent} onDone={handleDone} />
      )}

      {picking && (
        <MonthPicker
          date={date}
          today={today}
          onClose={() => setPicking(false)}
          onPick={(day) => {
            setSelectedDate(day);
            setPicking(false);
          }}
        />
      )}

      {importing && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImported={(remind) => window.dispatchEvent(new CustomEvent(CALENDAR_CHANGED, { detail: { remind } }))}
        />
      )}

      {dialog && (
        <EventDialog
          key={dialog.id}
          note={dialog.note}
          occurrence={dialog.occurrence || null}
          draft={dialog.draft}
          saving={saving}
          onClose={closeDialog}
          onSave={handleSave}
          onDelete={handleDelete}
          onDone={handleDone}
        />
      )}
    </div>
  );
};

export default Calendar;
