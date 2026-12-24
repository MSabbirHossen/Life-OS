import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { SPACES, getSpaceForPath, spacePath } from '../config/navigation';

// Desktop: the seven spaces as one row of pills.
export const SpaceNav = ({ className = '' }) => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const active = getSpaceForPath(pathname);

  return (
    <nav aria-label={t('tabs.label', 'Main')} className={`space-nav ${className}`}>
      <ul className="flex items-center gap-1 bg-surface p-1 rounded-full card-shadow">
        {SPACES.map((space) => {
          const isActive = active?.id === space.id;
          return (
            <li key={space.id}>
              <NavLink
                to={spacePath(space)}
                aria-current={isActive ? 'page' : undefined}
                style={isActive ? { viewTransitionName: 'space-pill' } : undefined}
                className={`flex items-center h-10 px-3.5 xl:px-4 rounded-full text-sm whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-accent text-[var(--color-on-accent)] font-bold'
                    : 'text-secondary font-semibold hover:text-primary hover:bg-subtle'
                }`}
              >
                {t(space.labelKey, space.fallback)}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default SpaceNav;
