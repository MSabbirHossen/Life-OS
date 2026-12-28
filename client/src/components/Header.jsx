import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { Sun, Moon, Monitor, LogOut, LogIn, Globe, Check, Plus, Settings, Code2, Download } from 'lucide-react';
import { Logo } from './Logo';
import { SpaceNav } from './SpaceNav';
import { useBackHandler } from '../hooks/useBackHandler';
import { DOWNLOAD_PATH } from '../config/appDownload';
import { isNativeApp } from '../utils/platform';

// Closes a dropdown on an outside click or Escape.
const useDismiss = (open, setOpen) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);
  useBackHandler(open, () => setOpen(false));
  return ref;
};

const menuClass = (isRTL) =>
  `absolute top-full mt-2 max-w-[calc(100vw-1.5rem)] bg-surface border border-theme rounded-2xl card-shadow p-1.5 z-50 ${
    isRTL ? 'left-0' : 'right-0'
  }`;

const iconButton =
  'w-11 h-11 flex items-center justify-center rounded-full text-secondary hover:text-primary hover:bg-surface transition-colors cursor-pointer';

export const Wordmark = ({ className = '' }) => {
  const { t, language } = useLanguage();
  return (
  <Link
    to="/dashboard"
    className={`inline-flex items-center gap-2 font-heading font-extrabold text-[22px] tracking-tight text-primary no-underline ${className}`}
    aria-label={t('common.appName')}
  >
    <Logo size={30} />
    <span>{language === 'en' ? <>life<span className="text-amber-500">.</span>os</> : t('common.appName')}</span>
  </Link>
  );
};

export const Header = ({ onOpenLog }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, effectiveTheme } = useTheme();
  const { language, setLanguage, supportedLanguages, currentLangObj, t, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useDismiss(showLangMenu, setShowLangMenu);
  const profileMenuRef = useDismiss(showProfileMenu, setShowProfileMenu);

  const goTo = (path) => {
    setShowProfileMenu(false);
    navigate(path);
  };

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : null;

  return (
    <header className="app-header sticky top-0 z-30 bg-bg/90 backdrop-blur-md">
      <div className="h-16 lg:h-[72px] max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <Wordmark />

        <SpaceNav className="hidden lg:block" />

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenLog}
            className="hidden lg:inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[var(--color-text-primary)] text-[var(--color-bg)] font-bold text-sm cursor-pointer hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" strokeWidth={2.6} aria-hidden="true" />
            {t('log.button', 'Log')}
          </button>

          {/* Language */}
          <div className="relative" ref={langMenuRef}>
            <button
              type="button"
              onClick={() => setShowLangMenu(!showLangMenu)}
              className={iconButton}
              aria-label={`${t('common.language', 'Language')}: ${currentLangObj.nativeName}`}
              aria-expanded={showLangMenu}
              title={`${t('common.language', 'Language')}: ${currentLangObj.nativeName}`}
            >
              <Globe className="w-[18px] h-[18px]" />
            </button>
            {showLangMenu && (
              <div className={`${menuClass(isRTL)} w-52`}>
                {supportedLanguages.map((lang) => {
                  const isActive = language === lang.code;
                  return (
                    <button
                      type="button"
                      key={lang.code}
                      onClick={() => {
                        setLanguage(lang.code);
                        setShowLangMenu(false);
                      }}
                      className={`w-full flex items-center justify-between min-h-11 px-3 rounded-xl text-sm transition-colors cursor-pointer ${
                        isActive ? 'bg-accent/10 text-accent font-bold' : 'text-primary font-semibold hover:bg-subtle'
                      }`}
                    >
                      <span className="flex flex-col items-start">
                        <span>{lang.nativeName}</span>
                        {lang.code !== language && <span className="text-xs text-muted font-medium">{t(`common.languages.${lang.code}`)}</span>}
                      </span>
                      {isActive && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Theme */}
          <button
            type="button"
            onClick={toggleTheme}
            className={iconButton}
            aria-label={`${t('common.theme', 'Theme')}: ${t(`common.themes.${theme}`)}`}
            title={`${t('common.theme', 'Theme')}: ${t(`common.themes.${theme}`)}`}
          >
            {theme === 'system' ? (
              <Monitor className="w-[18px] h-[18px]" />
            ) : effectiveTheme === 'dark' ? (
              <Moon className="w-[18px] h-[18px]" />
            ) : (
              <Sun className="w-[18px] h-[18px]" />
            )}
          </button>

          {/* Profile */}
          <div className="relative" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="w-11 h-11 rounded-full bg-accent/15 text-accent flex items-center justify-center text-sm font-bold cursor-pointer hover:bg-accent/25 transition-colors"
              aria-label={t('menu.profile', 'Profile and settings')}
              aria-expanded={showProfileMenu}
            >
              {initial || <Settings className="w-[18px] h-[18px]" />}
            </button>
            {showProfileMenu && (
              <div className={`${menuClass(isRTL)} w-60`}>
                {user && (
                  <div className="px-3 py-2.5 mb-1 border-b border-subtle">
                    <p className="text-sm font-bold text-primary truncate">{user.name}</p>
                    <p className="text-xs text-muted truncate mt-0.5">{user.email}</p>
                  </div>
                )}
                <button type="button" onClick={() => goTo('/settings')} className="menu-item">
                  <Settings className="w-4 h-4 shrink-0" />
                  {t('nav.settings', 'Settings')}
                </button>
                {!isNativeApp && (
                  <button type="button" onClick={() => goTo(DOWNLOAD_PATH)} className="menu-item">
                    <Download className="w-4 h-4 shrink-0" />
                    {t('nav.download')}
                  </button>
                )}
                <button type="button" onClick={() => goTo('/developer')} className="menu-item">
                  <Code2 className="w-4 h-4 shrink-0" />
                  {t('nav.developer', 'Developer Info')}
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={logout}
                    className="menu-item text-[var(--color-danger)]"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    {t('common.signOut', 'Sign Out')}
                  </button>
                ) : (
                  <button type="button" onClick={() => goTo('/login')} className="menu-item text-accent">
                    <LogIn className="w-4 h-4 shrink-0" />
                    {t('common.signIn', 'Sign In')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
