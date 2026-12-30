import React from 'react';
import { ArrowUpRight, Globe } from 'lucide-react';
import { Tile } from '../components/Bento';
import { Logo } from '../components/Logo';
import { ACADEMY, CHATS, PROFILES, SOURCE_URL } from '../config/developer';
import { useLanguage } from '../context/LanguageContext';

// Mail links open the mail app; everything else opens beside Life OS.
const outside = (link) => (link.startsWith('mailto:') ? { href: link } : { href: link, target: '_blank', rel: 'noopener noreferrer' });

const BrandMark = ({ color, path }) => (
  <span className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-white" style={{ background: color }} aria-hidden="true">
    {path ? (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d={path} />
      </svg>
    ) : (
      <Globe className="w-5 h-5" />
    )}
  </span>
);

const LinkRow = ({ link, mark, title, text }) => (
  <li>
    <a {...outside(link)} className="flex items-center gap-3 p-2 rounded-lg no-underline text-primary hover:bg-subtle transition-colors">
      {mark}
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold">{title}</span>
        <span className="block text-[13px] text-muted break-words">{text}</span>
      </span>
      <ArrowUpRight className="w-4 h-4 shrink-0 text-muted rtl:-scale-x-100" aria-hidden="true" />
    </a>
  </li>
);

const LIST = 'm-0 p-0 -mx-2 list-none flex flex-col gap-1';

export const DeveloperInfo = () => {
  const { t, name, digits } = useLanguage();

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col gap-4 pt-4 sm:pt-8">
      <header className="flex flex-col items-center gap-2 text-center mb-2">
        <span className="w-16 h-16 mb-1 rounded-full bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] flex items-center justify-center font-heading text-2xl font-extrabold" aria-hidden="true">
          {t('developer.initials')}
        </span>
        <h1 className="font-heading text-[2rem] leading-[1.05] font-extrabold tracking-tight text-primary">{t('developer.name')}</h1>
        <p className="text-base text-muted">{t('developer.role')}</p>
      </header>

      <Tile title={t('developer.direct')}>
        <ul className={LIST}>
          {CHATS.map((chat) => (
            <LinkRow
              key={chat.id}
              link={chat.link}
              mark={<BrandMark {...chat} />}
              title={t(`developer.links.${chat.id}`)}
              text={<bdi dir="ltr">{chat.handle.startsWith('+') ? digits(chat.handle) : chat.handle}</bdi>}
            />
          ))}
        </ul>
      </Tile>

      <Tile title={t('developer.projects')}>
        <ul className={LIST}>
          <LinkRow link={SOURCE_URL} mark={<Logo size={44} />} title={t('common.appName')} text={t('developer.source')} />
          <LinkRow
            link={ACADEMY.site}
            mark={
              <span className="w-11 h-11 rounded-sm bg-white shrink-0 flex items-center justify-center">
                <img src="/eta.svg" alt="" width="36" height="36" />
              </span>
            }
            title={<bdi>{name(ACADEMY.name)}</bdi>}
            text={t('developer.academy')}
          />
        </ul>
      </Tile>

      <ul className="m-0 p-0 mt-2 list-none flex flex-wrap justify-center gap-2" aria-label={t('developer.elsewhere')}>
        {PROFILES.map((profile) => (
          <li key={profile.id}>
            <a {...outside(profile.link)} className="block rounded-full hover:opacity-80 transition-opacity" aria-label={t(`developer.links.${profile.id}`)} title={t(`developer.links.${profile.id}`)}>
              <BrandMark {...profile} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default DeveloperInfo;
