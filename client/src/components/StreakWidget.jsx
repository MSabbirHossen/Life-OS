import React, { useState, useEffect } from 'react';
import { Flame, Clock, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Logo } from './Logo';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { readSavedToday } from '../utils/savedToday';
import { getFormattedDate } from '../utils/dateHelpers';
import { subscribeStreakUpdates } from '../utils/streakEvents';
import { useLanguage } from '../context/LanguageContext';

export const StreakWidget = ({ compact = false, className = '' }) => {
  const { t, isRTL, num } = useLanguage();
  const { user } = useAuth();
  const [streakData, setStreakData] = useState(() => {
    // The phone app starts from the last saved Today page.
    const saved = Capacitor.isNativePlatform() ? readSavedToday(localStorage, user, getFormattedDate()) : null;
    const streak = saved?.data.summary.streak;
    return {
      currentStreak: streak?.currentStreak || 0,
      isSecuredToday: Boolean(streak?.isSecuredToday),
      loading: !streak,
    };
  });

  const [timeRemaining, setTimeRemaining] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalSeconds: 0,
  });

  const [showTooltip, setShowTooltip] = useState(false);

  // Fetch streak state from dashboard summary
  const fetchStreak = async () => {
    try {
      const today = getFormattedDate();
      const res = await api.getShared(`/dashboard/summary?date=${today}`);
      const s = res.data?.summary?.streak;
      if (s) {
        setStreakData({
          currentStreak: s.currentStreak || 0,
          isSecuredToday: !!s.isSecuredToday,
          loading: false,
        });
      }
    } catch (e) {
      // Graceful fallback
      setStreakData((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    fetchStreak();
    const unsubscribe = subscribeStreakUpdates(fetchStreak);
    return () => unsubscribe();
  }, []);

  // Live ticking countdown to midnight local time
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      const diffMs = Math.max(0, midnight.getTime() - now.getTime());
      const totalSec = Math.floor(diffMs / 1000);

      const hours = Math.floor(totalSec / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      setTimeRemaining({
        hours,
        minutes,
        seconds,
        totalSeconds: totalSec,
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const { currentStreak, isSecuredToday, loading } = streakData;
  const { hours, minutes, seconds } = timeRemaining;
  const part = (n, unit) => t(`units.${unit}`).replace('{n}', num(n));
  const countdownFormatted = [part(hours, 'hours'), part(minutes, 'minutes'), part(seconds, 'seconds')].join(' ');
  const streakDays = t(currentStreak === 1 ? 'today.day' : 'today.days').replace('{n}', num(currentStreak));

  if (loading) {
    return (
      <div className={`flex items-center gap-2 px-3 ${compact ? 'h-12' : 'py-1.5'} rounded-2xl bg-subtle/50 text-xs text-secondary ${className}`}>
        <Logo size="xs" loading={true} />
        <span className={compact ? 'hidden sm:inline' : ''}>{t('streakWidget.loading', 'Loading streak...')}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onClick={() => setShowTooltip((prev) => !prev)}
    >
      <div
        className={`flex items-center gap-1.5 sm:gap-2 ${
          compact ? 'h-12 px-3.5' : 'px-2 sm:px-3 py-1 sm:py-1.5'
        } rounded-2xl border text-xs font-bold transition-all duration-200 cursor-pointer select-none ${
          isSecuredToday
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/15'
            : currentStreak > 0
            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15'
            : 'bg-subtle text-secondary border-theme hover:text-primary'
        }`}
      >
        <div className="flex items-center gap-1 shrink-0">
          <Flame
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
              isSecuredToday
                ? 'text-emerald-500 fill-emerald-500/30'
                : currentStreak > 0
                ? 'text-amber-500 fill-amber-500/30'
                : 'text-secondary'
            }`}
          />
          <span className="tracking-tight">{streakDays}</span>
        </div>

        {!compact && (
          <>
            <span className="text-theme opacity-40">|</span>

            <div className="flex items-center gap-1 text-[13px] font-semibold">
              <Clock className="w-3 h-3 opacity-70" />
              <span className="tabular-nums">{countdownFormatted}</span>
            </div>

            {/* Small Status Dot */}
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isSecuredToday
                  ? 'bg-emerald-500 '
                  : currentStreak > 0
                  ? 'bg-amber-500 '
                  : 'bg-muted'
              }`}
              title={isSecuredToday ? t('streakWidget.streakSecured') : t('streakWidget.streakAtRisk')}
            />
          </>
        )}
      </div>

      {/* Hover / Click Detail Popover */}
      {showTooltip && (
        <div className={`absolute top-full ${isRTL ? 'left-0' : 'right-0'} mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] p-3.5 bg-surface rounded-[22px] card-shadow z-50 animate-in fade-in zoom-in-95 duration-150 text-xs`}>
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-subtle">
            {isSecuredToday ? (
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            )}
            <span className="font-bold text-primary">
              {isSecuredToday ? t('streakWidget.streakSecured') : t('streakWidget.streakAtRisk')}
            </span>
          </div>

          <p className="text-[13px] text-secondary leading-relaxed mb-2.5">
            {isSecuredToday
              ? `${t('streakWidget.securedMsg')} (${streakDays})`
              : `${t('streakWidget.atRiskMsg')} (${streakDays})`}
          </p>

          <div className="flex items-center justify-between p-2 rounded-2xl bg-subtle tabular-nums font-bold text-primary text-xs">
            <span className="text-xs text-secondary font-sans font-bold">
              {isSecuredToday ? t('streakWidget.resetIn') : t('streakWidget.expiresIn')}
            </span>
            <span className={isSecuredToday ? 'text-emerald-500' : 'text-amber-500'}>
              {countdownFormatted}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default StreakWidget;
