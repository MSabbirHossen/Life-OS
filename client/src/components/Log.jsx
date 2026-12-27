import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatLongDate, formatNumber } from '../utils/hijri';
import { getFormattedDate } from '../utils/dateHelpers';
import { groupByDay, nearDay } from '../utils/logGroups';

// The list of saved entries on every page: one card, one row per entry.

const TONES = {
  plain: 'bg-subtle text-secondary',
  indigo: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  teal: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  coral: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
};

const VALUE_TONES = {
  plain: 'text-primary',
  indigo: 'text-[var(--tone-indigo-fg)]',
  teal: 'text-[var(--tone-teal-fg)]',
  coral: 'text-[var(--tone-coral-fg)]',
};

// The heading over a list, with how many entries it holds.
export const LogHeader = ({ title, count, action }) => {
  const { t, language } = useLanguage();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="text-lg font-bold text-primary tracking-tight">
        {title}
        {count > 0 && (
          <span className="ms-2 text-sm font-semibold text-muted">
            <span aria-hidden="true">{formatNumber(count, language)}</span>
            <span className="sr-only">{t(count === 1 ? 'logs.entry' : 'logs.entries').replace('{n}', formatNumber(count, language))}</span>
          </span>
        )}
      </h2>
      {action}
    </div>
  );
};

// `inCard`: the list already sits inside a card, so it draws none of its own.
export const LogList = ({ inCard = false, className = '', children }) => (
  <ul className={`m-0 list-none flex flex-col ${inCard ? 'p-0 -mx-2' : 'bg-surface card-shadow rounded-[24px] p-1.5 sm:p-2'} ${className}`}>
    {children}
  </ul>
);

const useDayName = () => {
  const { t, language } = useLanguage();
  return (date) => {
    const today = getFormattedDate();
    const near = nearDay(date, today);
    if (near) return t(near === 'today' ? 'common.today' : 'logs.yesterday');
    const thisYear = date.slice(0, 4) === today.slice(0, 4);
    return formatLongDate(date, language, { weekday: 'short', day: 'numeric', month: 'short', ...(thisYear ? {} : { year: 'numeric' }) });
  };
};

// Entries newest first, under a heading for each day.
export const LogDays = ({ entries, inCard = false, children }) => {
  const dayName = useDayName();
  return (
    <div className="flex flex-col gap-3">
      {groupByDay(entries).map(({ date, items }) => (
        <section key={date || 'none'}>
          {date && <h3 className={`text-[13px] font-bold text-muted mb-1 ${inCard ? '' : 'px-1'}`}>{dayName(date)}</h3>}
          <LogList inCard={inCard}>{items.map(children)}</LogList>
        </section>
      ))}
    </div>
  );
};

// Long text shows its start, and the rest on request.
export const LogText = ({ children: text, className = '' }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef(null);

  // Whether it is cut off depends on the width, so measure while it is closed.
  useEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined;
    const observer = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, open]);

  if (!text) return null;
  return (
    <div className="relative z-10">
      <p ref={ref} dir="auto" className={`whitespace-pre-line break-words ${open ? '' : 'line-clamp-4'} ${className}`}>
        {text}
      </p>
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-[13px] font-semibold text-accent cursor-pointer">
          {t(open ? 'logs.less' : 'logs.more')}
        </button>
      )}
    </div>
  );
};

// A round tick at the start of a row, for entries that can be finished.
export const LogTick = ({ done, label, onClick }) => (
  <button
    type="button"
    aria-pressed={Boolean(done)}
    aria-label={label}
    onClick={onClick}
    className={`relative z-10 w-10 h-10 rounded-full shrink-0 flex items-center justify-center border-2 cursor-pointer transition-colors ${
      done ? 'bg-[#0F7A6B] border-[#0F7A6B] text-white' : 'border-theme-strong text-transparent hover:border-[#0F7A6B] hover:text-[#0F7A6B]'
    }`}
  >
    <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
  </button>
);

/*
 * One entry. `meta` is a list of short facts (empty ones are skipped), `value`
 * the number that matters most. With `onEdit` or `to`, the whole row opens the
 * entry; the pencil only repeats that on wide screens. `reading` is for long
 * entries: the text can be selected, so only the pencil edits.
 */
export const LogRow = ({
  icon: Icon,
  tone = 'plain',
  lead,
  title,
  meta = [],
  note,
  value,
  valueNote,
  valueTone = 'plain',
  done = false,
  reading = false,
  to,
  onEdit,
  onDelete,
  deleteLabel,
  children,
}) => {
  const { t } = useLanguage();
  const facts = meta.filter(Boolean);
  const named = (key) => t(key).replace('{name}', () => title);
  const opens = "text-start text-inherit min-h-0 cursor-pointer no-underline after:content-[''] after:absolute after:inset-0 after:rounded-[18px]";

  return (
    <li className={`relative flex flex-wrap items-start gap-x-3 px-2 sm:px-2.5 py-2.5 rounded-[18px] min-w-0 transition-colors ${(onEdit && !reading) || to ? 'hover:bg-subtle' : ''}`}>
      {lead ||
        (Icon && (
          <span className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center ${TONES[tone]}`} aria-hidden="true">
            <Icon className="w-[18px] h-[18px]" />
          </span>
        ))}

      <div className="flex-1 min-w-0 min-h-10 flex flex-col justify-center gap-0.5">
        <div className="flex flex-wrap items-start justify-between gap-x-3">
          <h4 className={`flex-1 basis-[5rem] min-w-0 text-[15px] font-bold leading-snug break-words ${done ? 'line-through text-muted' : 'text-primary'}`}>
            {to ? (
              <Link to={to} className={opens}><bdi>{title}</bdi></Link>
            ) : onEdit && !reading ? (
              <button type="button" onClick={onEdit} title={t('common.edit')} className={opens}><bdi>{title}</bdi></button>
            ) : (
              <bdi>{title}</bdi>
            )}
          </h4>
          {value && (
            <span className={`shrink-0 max-w-[55%] text-end text-[15px] font-bold leading-snug tabular-nums break-words ${VALUE_TONES[valueTone]}`}>
              {value}
              {valueNote && <span className="block text-[13px] font-semibold text-muted">{valueNote}</span>}
            </span>
          )}
        </div>
        {facts.length > 0 && (
          <p className="text-[13px] text-muted flex flex-wrap items-center gap-x-1.5">
            {facts.map((fact, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <span className="min-w-0 break-words"><bdi>{fact}</bdi></span>
              </React.Fragment>
            ))}
          </p>
        )}
        <LogText className="text-[13px] text-secondary">{note}</LogText>
        {!reading && children}
      </div>

      {(onEdit || onDelete) && (
        <div className="relative z-10 flex items-center shrink-0 -me-1 mt-0.5">
          {onEdit && (
            <button type="button" onClick={onEdit} className={`icon-btn ${reading ? '' : 'max-sm:hidden'}`} title={t('common.edit')} aria-label={named('logs.editNamed')}>
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} className="icon-btn icon-btn-danger" title={deleteLabel || t('common.delete')} aria-label={deleteLabel ? `${deleteLabel}: ${title}` : named('logs.deleteNamed')}>
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Long text gets the full width, under the heading. */}
      {reading && children && <div className={`basis-full min-w-0 flex flex-col gap-0.5 pt-1 ${lead || Icon ? 'sm:ps-[3.25rem]' : ''}`}>{children}</div>}
    </li>
  );
};
