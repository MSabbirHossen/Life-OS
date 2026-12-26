import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { onRead } from '../utils/nativeVerses';
import { isNativeApp } from '../utils/platform';
import { syncReads } from '../utils/verseReads';

// Puts verses and hadith marked as read into the log and the account: on opening,
// on return, on signing in and, in the apps, when one is marked on its
// notification. Renders nothing.
export const VerseReadSync = () => {
  const { user, loading } = useAuth();
  const { t, language } = useLanguage();
  const userId = user?._id || user?.id || null;

  useEffect(() => {
    if (loading) return undefined;
    const sync = () => syncReads({ user: userId, language, t });
    const onVisible = () => document.visibilityState === 'visible' && sync();
    sync();
    const handle = isNativeApp ? onRead(sync) : null;
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      handle?.then((h) => h.remove());
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, loading, language, t]);

  return null;
};

export default VerseReadSync;
