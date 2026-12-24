import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useCalendarEvents } from '../../hooks/useCalendarEvents';
import { occurrencesBetween, onDay } from '../../utils/calendar';
import { formatNumber } from '../../utils/hijri';
import { Tile, Meta } from '../Bento';
import { pill } from '../bentoStyles';
import { timeLabel } from './DayList';
import { colorOf } from './eventStyles';

const SHOWN = 4;

// Today page: what the calendar holds for the chosen day.
export const PlanTile = ({ date, ...tile }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { events } = useCalendarEvents(date, date);
  const list = onDay(occurrencesBetween(events, date, date), date);

  return (
    <Tile title={t('calendar.plan')} link="/calendar" linkLabel={t('calendar.title')} className="sm:col-span-2" {...tile}>
      {list.length ? (
        <ul className="flex flex-col gap-2.5">
          {list.slice(0, SHOWN).map((o) => (
            <li key={o.key} className="flex items-center gap-3 min-w-0">
              <span className="w-1.5 h-9 rounded-full shrink-0" style={{ background: colorOf(o.event) }} aria-hidden="true" />
              <span className="flex flex-col min-w-0">
                <span className="text-[15px] font-bold truncate">{o.event.title}</span>
                <span className="text-[13px] text-muted">{timeLabel(o, date, language, t)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Meta>{t('calendar.nothingPlanned')}</Meta>
      )}
      <div className="mt-auto flex items-center gap-3">
        <button type="button" onClick={() => navigate('/calendar?new=1')} className={`${pill.base} bg-subtle text-primary hover:bg-[var(--color-surface-active)]`}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('calendar.newEvent')}
        </button>
        {list.length > SHOWN && <Meta>{t('calendar.more').replace('{n}', formatNumber(list.length - SHOWN, language))}</Meta>}
      </div>
    </Tile>
  );
};

export default PlanTile;
