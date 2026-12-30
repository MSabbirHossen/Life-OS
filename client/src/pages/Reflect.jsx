import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, Check, ExternalLink, Shuffle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BentoHeader, Meta, Tile } from '../components/Bento';
import { Button } from '../components/Button';
import { VerseLog } from '../components/VerseLog';
import { notifyError } from '../utils/alerts';
import { canNotify } from '../utils/notifications';
import { VERSE_LOG_CHANGED, VERSE_LOG_KEY, logFor } from '../utils/verseLog';
import { markRead, unmarkRead } from '../utils/verseReads';
import { linkOf, loadItem, loadVerseSettings, parseItem, placeOf, randomItem, referenceOf, translationsOf } from '../utils/verses';

const pick = () => randomItem(loadVerseSettings(localStorage).sources);

// One verse or hadith in full: the one a notification was about (?item=), or a
// random one.
export const Reflect = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const userId = user?._id || user?.id || null;
  const [params, setParams] = useSearchParams();
  const [first] = useState(pick);
  const asked = params.get('item');
  const id = parseItem(asked) ? asked : first;
  const [shown, setShown] = useState({ id: null, item: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadItem(id)
      .then((item) => current && setShown({ id, item, failed: false }))
      .catch((err) => {
        console.error('[Verses]:', err?.message);
        if (current) setShown({ id, item: null, failed: true });
      });
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const [log, setLog] = useState([]);
  useEffect(() => {
    const read = () => setLog(logFor(localStorage, userId));
    const onStorage = ({ key }) => key === VERSE_LOG_KEY && read();
    read();
    window.addEventListener(VERSE_LOG_CHANGED, read);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(VERSE_LOG_CHANGED, read);
      window.removeEventListener('storage', onStorage);
    };
  }, [userId]);

  const remove = useCallback(async (entry) => {
    try {
      await unmarkRead(entry);
    } catch (err) {
      console.error('[Verse log]:', err?.code, err?.message);
      notifyError(err, t('verses.log.failed'));
    }
  }, [t]);
  const done = log.find((e) => e.item === id);

  // A new text starts at its top, also when this page was already open.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [id]);

  const { item } = shown;
  const failed = shown.failed && shown.id === id;
  const link = item && linkOf(item);
  const place = item && placeOf(item, language, t);

  return (
    <div className="space-y-5 sm:space-y-6">
      <BentoHeader
        title={t('verses.pageTitle')}
        subtitle={t('verses.pageSubtitle')}
        actions={(
          <Button icon={Shuffle} onClick={() => setParams({ item: pick() }, { replace: true })}>{t('verses.another')}</Button>
        )}
      />

      <div aria-live="polite">
        {failed ? (
          <Tile>
            <p role="alert" className="text-sm font-semibold">{t('verses.failed')}</p>
            <div><Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>{t('verses.retry')}</Button></div>
          </Tile>
        ) : !item ? (
          <Tile><Meta>{t('verses.loading')}</Meta></Tile>
        ) : (
          <Tile title={referenceOf(item, language, t)}>
            {place && <Meta>{place}</Meta>}
            {item.ar && (
              <p lang="ar" dir="rtl" className={`m-0 text-primary ${item.source === 'quran' ? 'quran-text text-[1.75rem] sm:text-[2rem]' : 'hadith-text text-xl sm:text-2xl'}`}>
                {item.ar}
              </p>
            )}
            {translationsOf(item, language, t).map(({ text, by, lang }) => (
              <figure key={by || lang} className="m-0 flex flex-col gap-1.5">
                <blockquote lang={lang} dir="ltr" className="m-0 text-base sm:text-lg leading-relaxed text-start">{text}</blockquote>
                {by && <figcaption className="text-sm opacity-80">— {by}</figcaption>}
              </figure>
            ))}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Button
                variant={done ? 'secondary' : 'primary'}
                icon={Check}
                onClick={() => (done ? remove(done) : markRead(id, { user: userId, language, t }))}
              >
                {t(done ? 'verses.read' : 'verses.markRead')}
              </Button>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-11 text-sm font-bold text-accent"
              >
                {t('verses.readOn').replace('{site}', t(`verses.sites.${link.site}`))}
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </Tile>
        )}
      </div>

      <VerseLog key={selectedDate} entries={log} selectedDate={selectedDate} signedIn={Boolean(user)} onRemove={remove} />

      {canNotify && (
        <Link to="/settings#verses" className="inline-flex items-center gap-2 min-h-11 text-sm font-bold text-accent">
          <Bell className="w-4 h-4" aria-hidden="true" />
          {t('verses.inSettings')}
        </Link>
      )}
    </div>
  );
};

export default Reflect;
