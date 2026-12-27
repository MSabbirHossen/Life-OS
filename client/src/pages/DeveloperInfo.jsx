import React, { useState } from 'react';
import { ArrowUpRight, Building2, Check, Copy, Globe, GraduationCap, Mail } from 'lucide-react';
import { BentoHeader, Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Choices, Field } from '../components/FormKit';
import { CHATS, EMAIL, PROFILES, SOURCE_URL, TOOLS, TOPICS, VENTURES, emailUrl, whatsAppUrl } from '../config/developer';
import { useLanguage } from '../context/LanguageContext';
import { showErrorToast } from '../utils/alerts';

const VENTURE_ICONS = { academy: GraduationCap, freelance: Building2 };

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

const CopyEmail = () => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showErrorToast(EMAIL, t('developer.copyFailed'));
    }
  };

  return (
    <button type="button" onClick={copy} className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-muted hover:text-primary hover:bg-subtle cursor-pointer transition-colors" aria-label={t('developer.copyEmail')} title={t('developer.copyEmail')}>
      {copied ? <Check className="w-4 h-4 text-[var(--tone-teal-fg)]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
      <span className="sr-only" role="status">{copied ? t('developer.copied') : ''}</span>
    </button>
  );
};

// Writing here only fills in the message; the person sends it in their own app.
const MessageTile = ({ className }) => {
  const { t } = useLanguage();
  const [topic, setTopic] = useState('idea');
  const [text, setText] = useState('');
  const body = text.trim();
  const subject = `${t('common.appName')}: ${t(`developer.topics.${topic}`)}`;

  return (
    <Tile title={t('developer.write')} className={className}>
      <Choices label={t('developer.topic')} value={topic} onChange={setTopic} options={TOPICS.map((id) => ({ value: id, label: t(`developer.topics.${id}`) }))} />
      <Field label={t('developer.message')} hint={t('developer.messageHint')}>
        <textarea rows={5} dir={text ? 'auto' : undefined} value={text} onChange={(e) => setText(e.target.value)} placeholder={t(`developer.placeholders.${topic}`)} className="textarea-base" />
      </Field>
      <div className="flex flex-wrap gap-2 mt-auto">
        <a {...outside(whatsAppUrl(body && `${subject}\n\n${body}`))} className={`${pill.base} ${pill.primary} no-underline grow sm:grow-0 whitespace-nowrap`}>
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={CHATS[0].path} /></svg>
          {t('developer.viaWhatsApp')}
        </a>
        <a href={emailUrl(subject, body)} className={`${pill.base} bg-subtle text-primary hover:bg-[var(--color-surface-active)] no-underline grow sm:grow-0 whitespace-nowrap`}>
          <Mail className="w-4 h-4" aria-hidden="true" />
          {t('developer.viaEmail')}
        </a>
      </div>
    </Tile>
  );
};

export const DeveloperInfo = () => {
  const { t, name, digits } = useLanguage();

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <BentoHeader title={t('developer.title')} subtitle={t('developer.subtitle')} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* Who */}
        <Tile tone="ink" className="lg:col-span-2">
          <div className="flex items-center gap-4">
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-[24px] bg-white/10 text-[#C9C2FB] shrink-0 flex items-center justify-center font-heading text-2xl sm:text-3xl font-extrabold" aria-hidden="true">
              {t('developer.initials')}
            </span>
            <div className="min-w-0">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('developer.name')}</h2>
              <p className="text-sm font-semibold text-[#C9C2FB]">{t('developer.role')}</p>
            </div>
          </div>
          <p className="text-[15px] leading-relaxed max-w-[60ch]">{t('developer.bio')}</p>
          <p className="text-sm font-semibold text-[#8FE0D0] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#4CC4AE]" aria-hidden="true" />
            {t('developer.available')}
          </p>
          <p className="mt-auto text-[13px] text-[var(--tile-ink-muted)]">
            {t('developer.worksWith')} <bdi>{TOOLS.map(name).join(' · ')}</bdi>
          </p>
        </Tile>

        {/* Why */}
        <Tile tone="teal" title={t('developer.why')} className="order-last lg:order-none">
          <p className="text-[15px] leading-relaxed">{t('developer.whyText')}</p>
          <a {...outside(SOURCE_URL)} className={`${pill.base} ${pill.surface} no-underline self-start mt-auto`}>
            {t('developer.source')}
            <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />
          </a>
        </Tile>

        <MessageTile className="lg:col-span-2" />

        {/* Reach directly */}
        <Tile title={t('developer.direct')}>
          <Meta className="-mt-3 text-muted">{t('developer.fastest')}</Meta>
          <ul className="m-0 p-0 -mx-2 list-none flex flex-col gap-1">
            {CHATS.map((chat) => (
              <li key={chat.id} className="flex items-center gap-1">
                <a {...outside(chat.link)} className="flex-1 min-w-0 flex items-center gap-3 p-2 rounded-[18px] no-underline text-primary hover:bg-subtle transition-colors">
                  <BrandMark {...chat} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold">{t(`developer.links.${chat.id}`)}</span>
                    <span className="block text-[13px] text-muted break-all"><bdi dir="ltr">{chat.handle.startsWith('+') ? digits(chat.handle) : chat.handle}</bdi></span>
                  </span>
                </a>
                {chat.id === 'email' && <CopyEmail />}
              </li>
            ))}
          </ul>
        </Tile>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-primary tracking-tight">{t('developer.elsewhere')}</h2>
        <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {PROFILES.map((profile) => (
            <li key={profile.id}>
              <a {...outside(profile.link)} className="group h-full flex items-center gap-3 p-3 sm:p-4 rounded-[24px] bg-surface card-shadow no-underline text-primary hover:bg-[var(--color-surface-hover)] transition-colors">
                <BrandMark {...profile} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-bold">{t(`developer.links.${profile.id}`)}</span>
                  <span className="block text-[13px] text-muted">{t(`developer.about.${profile.id}`)}</span>
                </span>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-muted group-hover:text-accent rtl:-scale-x-100" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-primary tracking-tight">{t('developer.soon')}</h2>
        <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
          {VENTURES.map(({ id, name: title }) => {
            const Icon = VENTURE_ICONS[id];
            return (
              <li key={id} className="flex items-center gap-3 p-3 sm:p-4 rounded-[24px] border border-dashed border-theme-strong text-primary">
                <span className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)]" aria-hidden="true">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold"><bdi>{name(title)}</bdi></span>
                  <span className="block text-[13px] text-muted">{t(`developer.about.${id}`)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

export default DeveloperInfo;
