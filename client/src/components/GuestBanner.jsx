import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, X, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const GuestBanner = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(() => {
    return sessionStorage.getItem('lifeos_guest_banner_dismissed') === 'true';
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('lifeos_guest_banner_dismissed', 'true');
    } catch (e) {}
  };

  return (
    <div className="mb-5 rounded-[28px] bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] p-4 sm:p-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-surface/70 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold bg-surface/70 px-2.5 py-0.5 rounded-full">Preview Mode</span>
              <p className="text-sm font-bold leading-snug">You are currently exploring Life OS without an account.</p>
            </div>
            <p className="text-[13px] opacity-80 mt-1 leading-normal">
              Any data or changes you input will not be saved. Sign in or create a free account to store and sync your progress.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="flex-1 sm:flex-initial h-11 flex items-center justify-center gap-1.5 px-4 rounded-full bg-accent text-[var(--color-on-accent)] font-bold text-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Sign In to Save</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-11 h-11 rounded-full hover:bg-surface/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Dismiss preview notice for this session"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GuestBanner;
