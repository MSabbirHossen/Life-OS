import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatNumber } from '../utils/hijri';
import { titleOf } from '../utils/verseLog';
import { VERSES_PATH, parseItem } from '../utils/verses';
import { Meta, Tile } from './Bento';
import { Button } from './Button';

const STEP = 10;

// Every verse and hadith marked as read, newest first.
export const VerseLog = ({ entries, signedIn, onRemove }) => {
  const { t, language } = useLanguage();
  const [count, setCount] = useState(STEP);
  const verses = entries.filter((e) => parseItem(e.item).source === 'quran').length;
  const when = (at) => new Date(at).toLocaleString(language, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  return (
    <Tile title={t('verses.log.title')} link={signedIn ? '/islamic' : undefined} linkLabel={t('verses.log.open')}>
      {entries.length === 0 ? (
        <Meta>{t('verses.log.empty')}</Meta>
      ) : (
        <>
          <Meta>
            {t('verses.log.counts')
              .replace('{verses}', formatNumber(verses, language))
              .replace('{hadith}', formatNumber(entries.length - verses, language))}
          </Meta>
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {entries.slice(0, count).map((entry) => (
              <li key={`${entry.item}-${entry.at}`} className="flex items-center gap-1 rounded-2xl bg-subtle ps-4 pe-1.5">
                <Link to={`${VERSES_PATH}?item=${entry.item}`} className="flex-1 min-w-0 py-2.5 no-underline text-primary">
                  <span className="block text-sm font-bold break-words">{titleOf(entry, language, t)}</span>
                  <span className="block text-[13px] text-secondary">{when(entry.at)}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => onRemove(entry)}
                  className="icon-btn shrink-0"
                  aria-label={`${t('verses.log.remove')}: ${titleOf(entry, language, t)}`}
                  title={t('verses.log.remove')}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {entries.length > count && (
            <div><Button variant="secondary" size="sm" onClick={() => setCount((n) => n + STEP)}>{t('verses.log.more')}</Button></div>
          )}
        </>
      )}
      {!signedIn && <Meta>{t('verses.log.guest')}</Meta>}
    </Tile>
  );
};

export default VerseLog;
