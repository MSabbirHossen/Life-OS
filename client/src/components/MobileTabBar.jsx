import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Moon, Sprout, MoreHorizontal, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSpaceForPath, MORE_SPACE_IDS, MORE_PATHS } from '../config/navigation';

// Phones and small tablets: Today, Deen, Log, Growth, More. Body, Money,
// Journal, Insights and Settings live under More.
export const MobileTabBar = ({ onOpenLog }) => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const space = getSpaceForPath(pathname);
  const activeTab = space
    ? MORE_SPACE_IDS.includes(space.id)
      ? 'more'
      : space.id
    : MORE_PATHS.some((p) => pathname.startsWith(p))
    ? 'more'
    : null;

  const tabs = [
    { id: 'today', path: '/dashboard', label: t('tabs.today', 'Today'), icon: Home },
    { id: 'deen', path: '/islamic', label: t('tabs.deen', 'Deen'), icon: Moon },
    { id: 'log' },
    { id: 'growth', path: '/habits', label: t('tabs.growth', 'Growth'), icon: Sprout },
    { id: 'more', path: '/more', label: t('tabs.more', 'More'), icon: MoreHorizontal },
  ];

  return (
    <nav className="mobile-tab-bar lg:hidden" aria-label={t('tabs.label', 'Main')}>
      <ul className="grid grid-cols-5 h-[var(--tab-bar-height)] items-center">
        {tabs.map((tab) => {
          if (tab.id === 'log') {
            return (
              <li key="log" className="flex justify-center">
                <button
                  type="button"
                  onClick={onOpenLog}
                  className="w-14 h-14 -mt-5 rounded-[20px] bg-accent text-[var(--color-on-accent)] flex items-center justify-center shadow-[0_8px_18px_var(--color-accent-glow)] cursor-pointer active:scale-95 transition-transform"
                  aria-label={t('log.title', 'Log something')}
                >
                  <Plus className="w-6 h-6" strokeWidth={2.4} />
                </button>
              </li>
            );
          }
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <li key={tab.id} className="min-w-0">
              <NavLink
                to={tab.path}
                aria-current={isActive ? 'page' : undefined}
                className={`h-14 flex flex-col items-center justify-center gap-0.5 px-1 select-none transition-colors ${
                  isActive ? 'text-accent' : 'text-muted active:text-primary'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-14 h-8 rounded-full transition-colors ${
                    isActive ? 'bg-[var(--tone-indigo-bg)]' : ''
                  }`}
                  style={isActive ? { viewTransitionName: 'tab-pill' } : undefined}
                >
                  <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                </span>
                <span className={`text-[11px] leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-semibold'}`}>
                  {tab.label}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileTabBar;
