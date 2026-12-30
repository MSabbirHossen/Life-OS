import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery';

/** The workout or the meals of an open day. Side by side on a wide screen; on a phone each folds, so both are in reach. */
export const DayPart = ({ icon: Icon, title, summary, startOpen = false, children }) => {
  const wide = useMediaQuery('(min-width: 1024px)');
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  const shown = wide || open;
  const heading = (
    <>
      <Icon className="w-5 h-5 shrink-0 text-accent" aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block text-base font-bold text-primary">{title}</span>
        {!shown && <span className="block text-[13px] font-normal text-muted truncate">{summary}</span>}
      </span>
    </>
  );
  return (
    <section className="flex flex-col gap-3 min-w-0 rounded-lg bg-subtle p-3">
      {wide ? (
        <h3 className="flex items-center gap-2.5 min-h-11">{heading}</h3>
      ) : (
        <h3>
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="w-full min-h-11 flex items-center gap-2.5 text-start cursor-pointer">
            {heading}
            <ChevronDown className={`w-5 h-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </h3>
      )}
      <div id={id} hidden={!shown} className={shown ? 'flex flex-col gap-4' : undefined}>{shown && children}</div>
    </section>
  );
};
