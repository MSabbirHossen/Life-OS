import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { onRead } from '../utils/nativeVerses';
import { isNativeApp } from '../utils/platform';
import { ACCOUNT_CHANGED } from '../utils/syncState';
import { syncReads } from '../utils/verseReads';

// Puts verses and hadith marked as read into the log and the account: on opening,
// on return, on signing in, after a change on another device and, in the apps, when one is marked on its
// notification. Renders nothing.
export const VerseReadSync = () => {
  const { user, loading } = useAuth();
  const { t, language } = useLanguage();
  const userId = user?._id || user?.id || null;

  useEffect(() => {
    if (loading) return undefined;
    const sync = () => syncReads({ user: userId, language, t });
    const syncBoth = () => syncReads({ user: userId, language, t, receive: true });
    const onVisible = () => document.visibilityState === 'visible' && sync();
    syncBoth();
    const handle = isNativeApp ? onRead(sync) : null;
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(ACCOUNT_CHANGED, syncBoth);
    return () => {
      handle?.then((h) => h.remove());
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(ACCOUNT_CHANGED, syncBoth);
    };
  }, [userId, loading, language, t]);

  return null;
};

export default VerseReadSync;
