import React, { useState } from 'react';
import { BookOpen, Quote } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LogList, LogRow } from './Log';
import { ShowMore } from './ShowMore';
import { comma, dateFormatter, formatNumber, formatTime } from '../utils/locale';
import { titleOf } from '../utils/verseLog';
import { VERSES_PATH, parseItem } from '../utils/verses';
import { Meta, Tile } from './Bento';

const STEP = 10;

// Every verse and hadith marked as read, newest first.
export const VerseLog = ({ entries, signedIn, onRemove }) => {
  const { t, language } = useLanguage();
  const [count, setCount] = useState(STEP);
  const verses = entries.filter((e) => parseItem(e.item).source === 'quran').length;
  const when = (at) => `${dateFormatter(language, { day: 'numeric', month: 'short' }).format(new Date(at))}${comma(language)}${formatTime(new Date(at), language)}`;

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
          <LogList inCard>
            {entries.slice(0, count).map((entry) => (
              <LogRow
                key={`${entry.item}-${entry.at}`}
                icon={parseItem(entry.item).source === 'quran' ? BookOpen : Quote}
                tone="teal"
                title={titleOf(entry, language, t)}
                meta={[when(entry.at)]}
                to={`${VERSES_PATH}?item=${entry.item}`}
                onDelete={() => onRemove(entry)}
                deleteLabel={t('verses.log.remove')}
              />
            ))}
          </LogList>
          <ShowMore total={entries.length} visible={count} onMore={() => setCount((n) => n + STEP)} />
        </>
      )}
      {!signedIn && <Meta>{t('verses.log.guest')}</Meta>}
    </Tile>
  );
};

export default VerseLog;
