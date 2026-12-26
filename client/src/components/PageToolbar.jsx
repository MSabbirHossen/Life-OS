import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getSpaceForPath } from '../config/navigation';
import { DateControl } from './DateControl';
import { StreakWidget } from './StreakWidget';

// Above every page: the pages of the current space (when it has more than
// one), then the day picker and the streak.
export const PageToolbar = ({ selectedDate, setSelectedDate }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const space = getSpaceForPath(pathname);
  if (!space) return null;
  const ownDates = space.routes.find((r) => r.path === pathname)?.ownDates;
  const subRoutes = space.routes.length > 1 ? space.routes : null;

  const showDay = Boolean(setSelectedDate) && !ownDates;

  // Tabs, streak and day are all 48px high. Wide screens put them on one line.
  // Smaller ones can't fit four tabs and the day, so on every page the day gets
  // the line below the tabs: it never moves from one page to the next. Both lines
  // fill the width there, with the spare space shared equally between the tabs.
  // A page with its own dates has only the streak left, which fits beside the tabs.
  return (
    <div className={`page-toolbar flex ${showDay ? 'flex-wrap lg:flex-nowrap' : 'flex-nowrap'} items-center justify-between gap-2 sm:gap-3 mb-5 sm:mb-6`}>
      {subRoutes && (
        <nav aria-label={t(space.labelKey, space.fallback)} className="touch-scroll-x no-scrollbar min-w-0 w-full lg:w-auto">
          <ul className="flex items-center gap-1 bg-surface p-1 rounded-2xl card-shadow min-w-max">
            {subRoutes.map((route) => (
              <li key={route.path} className="flex-auto">
                <NavLink
                  to={route.path}
                  style={({ isActive }) => (isActive ? { viewTransitionName: 'sub-pill' } : undefined)}
                  className={({ isActive }) =>
                    `flex items-center justify-center h-10 px-1 sm:px-3.5 rounded-xl text-sm whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-accent text-[var(--color-on-accent)] font-bold'
                        : 'text-secondary font-semibold hover:text-primary hover:bg-subtle'
                    }`
                  }
                >
                  {t(route.labelKey, route.fallback)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {setSelectedDate && (
        <div
          className={`flex items-center justify-between gap-2 shrink-0 max-w-full ${
            showDay ? 'w-full lg:w-auto lg:ms-auto' : 'ms-auto'
          }`}
        >
          {showDay && <DateControl selectedDate={selectedDate} setSelectedDate={setSelectedDate} />}
          {user && <StreakWidget compact className="shrink-0 lg:order-first" />}
        </div>
      )}
    </div>
  );
};

export default PageToolbar;
