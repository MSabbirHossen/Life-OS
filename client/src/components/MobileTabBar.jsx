import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CheckSquare, BookOpen, GraduationCap, Wallet } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

// Bottom navigation for the Android app: the five beta modules. Every other
// module stays reachable from the menu button in the header.
export const MobileTabBar = () => {
  const { t } = useLanguage();

  const tabs = [
    { path: '/dashboard', label: t('tabs.home', 'Home'), icon: LayoutDashboard },
    { path: '/habits', label: t('tabs.habits', 'Habits'), icon: CheckSquare },
    { path: '/journal', label: t('tabs.journal', 'Journal'), icon: BookOpen },
    { path: '/study', label: t('tabs.study', 'Study'), icon: GraduationCap },
    { path: '/finance', label: t('tabs.finance', 'Finance'), icon: Wallet },
  ];

  return (
    <nav className="mobile-tab-bar lg:hidden" aria-label={t('tabs.label', 'Main')}>
      <ul className="grid grid-cols-5 h-16">
        {tabs.map(({ path, label, icon: Icon }) => (
          <li key={path} className="min-w-0">
            <NavLink
              to={path}
              className={({ isActive }) =>
                `h-full flex flex-col items-center justify-center gap-1 px-1 select-none transition-colors ${
                  isActive ? 'text-accent' : 'text-secondary active:text-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex items-center justify-center w-14 h-8 rounded-full transition-colors ${
                      isActive ? 'bg-accent/15' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className={`text-[11px] leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-semibold'}`}>
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default MobileTabBar;
