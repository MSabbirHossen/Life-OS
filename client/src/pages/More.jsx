import React from 'react';
import { Link } from 'react-router-dom';
import { Settings, Code2, Download, ChevronRight, ChevronLeft, LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DOWNLOAD_PATH } from '../config/appDownload';
import { isNativeApp } from '../utils/platform';
import { SPACES, MORE_SPACE_IDS, spacePath } from '../config/navigation';

const TILE_TONES = {
  body: 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]',
  money: 'bg-[var(--tone-teal-bg)] text-[var(--tone-teal-fg)]',
  journal: 'bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]',
  insights: 'bg-surface text-primary card-shadow',
};

const HINTS = {
  body: ['more.bodyHint', 'Workouts, calories and water'],
  money: ['more.moneyHint', 'Budget and spending'],
  journal: ['more.journalHint', 'Reflection and mood'],
  insights: ['more.insightsHint', 'Weekly trends and review'],
};

// Phone only: the spaces and pages that have no tab of their own.
export const More = () => {
  const { user, logout } = useAuth();
  const { t, isRTL } = useLanguage();
  const Chevron = isRTL ? ChevronLeft : ChevronRight;
  const spaces = SPACES.filter((s) => MORE_SPACE_IDS.includes(s.id));

  const rowClass =
    'flex items-center justify-between gap-3 min-h-14 px-4 text-[15px] font-semibold text-primary no-underline hover:bg-subtle transition-colors';

  return (
    <div className="flex flex-col gap-5 max-w-xl mx-auto">
      <h1 className="font-heading text-[2rem] leading-[1.05] font-extrabold tracking-tight text-primary">{t('tabs.more', 'More')}</h1>

      <div className="flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-full bg-accent/15 text-accent flex items-center justify-center font-bold text-lg">
          {user?.name ? user.name.charAt(0).toUpperCase() : <Settings className="w-5 h-5" />}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-heading text-xl font-extrabold text-primary truncate">
            {user?.name || t('more.guest', 'Guest')}
          </span>
          <span className="text-sm text-muted truncate">{user?.email || t('more.guestHint', 'Sign in to sync your data')}</span>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2.5">
        {spaces.map((space) => {
          const Icon = space.icon;
          const [hintKey, hint] = HINTS[space.id];
          return (
            <li key={space.id}>
              <Link
                to={spacePath(space)}
                className={`h-full min-h-[124px] rounded-[22px] p-4 flex flex-col gap-3 no-underline ${TILE_TONES[space.id]}`}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-heading text-xl font-extrabold">{t(space.labelKey, space.fallback)}</span>
                  <span className="text-[13px] font-medium opacity-90">{t(hintKey, hint)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="bg-surface rounded-[22px] card-shadow overflow-hidden divide-y divide-[var(--color-border-subtle)]">
        <Link to="/settings" className={rowClass}>
          <span className="flex items-center gap-3"><Settings className="w-5 h-5 text-muted" />{t('nav.settings', 'Settings')}</span>
          <Chevron className="w-4 h-4 text-muted" />
        </Link>
        {!isNativeApp && (
          <Link to={DOWNLOAD_PATH} className={rowClass}>
            <span className="flex items-center gap-3"><Download className="w-5 h-5 text-muted" />{t('nav.download')}</span>
            <Chevron className="w-4 h-4 text-muted" />
          </Link>
        )}
        <Link to="/developer" className={rowClass}>
          <span className="flex items-center gap-3"><Code2 className="w-5 h-5 text-muted" />{t('nav.developer', 'Developer Info')}</span>
          <Chevron className="w-4 h-4 text-muted" />
        </Link>
        {user ? (
          <button type="button" onClick={logout} className={`${rowClass} w-full cursor-pointer text-[var(--color-danger)]`}>
            <span className="flex items-center gap-3"><LogOut className="w-5 h-5" />{t('common.signOut', 'Sign Out')}</span>
          </button>
        ) : (
          <Link to="/login" className={`${rowClass} text-accent`}>
            <span className="flex items-center gap-3"><LogIn className="w-5 h-5" />{t('common.signIn', 'Sign In')}</span>
            <Chevron className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
};

export default More;
