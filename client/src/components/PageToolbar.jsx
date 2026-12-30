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
  const edges = '-mx-3 px-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 py-2 lg:py-0';

  // Tabs, streak and day are all 48px high. Wide screens put them on one line.
  // Smaller ones can't fit four tabs and the day, so there the tabs fill the width
  // and the day gets the line below: neither moves from one page to the next. The
  // tabs stay at the top while the page scrolls (.page-tabs); the wrapper is
  // `contents` there, since they can only stay inside the box that holds them.
  // A page with its own dates has no second line, so its streak shows on wide
  // screens only.
  return (
    <div className="page-toolbar contents lg:flex items-center justify-between gap-3 lg:mb-6">
      {subRoutes && (
        <div className={`page-tabs min-w-0 ${edges} ${showDay ? '' : 'mb-3 sm:mb-4 lg:mb-0'}`}>
          <nav aria-label={t(space.labelKey, space.fallback)} className="touch-scroll-x no-scrollbar rounded-2xl">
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
        </div>
      )}

      {(showDay || user) && (
        <div
          className={`${showDay ? 'flex' : 'hidden lg:flex'} items-center justify-between gap-2 shrink-0 w-full lg:w-auto max-w-full lg:ms-auto mb-5 sm:mb-6 lg:mb-0`}
        >
          {showDay && <DateControl selectedDate={selectedDate} setSelectedDate={setSelectedDate} />}
          {user && <StreakWidget compact className="shrink-0 lg:order-first" />}
        </div>
      )}
    </div>
  );
};

export default PageToolbar;
