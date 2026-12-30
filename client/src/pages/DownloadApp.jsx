import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowUpRight, Download } from 'lucide-react';
import { Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { Choices, More } from '../components/FormKit';
import { Logo } from '../components/Logo';
import { APK_URL, RELEASES_URL, ZIP_URL, findAndroidApp } from '../config/appDownload';
import { useLanguage } from '../context/LanguageContext';
import { isNativeApp } from '../utils/platform';

const bigButton = `${pill.base} ${pill.primary} no-underline w-full !h-14 !text-base`;

// iPads say they are Macs, but only they have a touch screen.
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isPhone = () => isApple() || /Android/.test(navigator.userAgent);

const Steps = ({ items }) => {
  const { num } = useLanguage();
  return (
    <ol className="m-0 p-0 list-none flex flex-col gap-4">
      {items.map((text, i) => (
        <li key={text} className="flex items-center gap-3 text-base">
          <span className="w-9 h-9 rounded-full bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] shrink-0 flex items-center justify-center text-[15px] font-bold" aria-hidden="true">
            {num(i + 1)}
          </span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
};

const Android = () => {
  const { t, num, digits } = useLanguage();
  const [app, setApp] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    findAndroidApp().then((found) => active && setApp(found));
    return () => {
      active = false;
    };
  }, []);

  if (app.status === 'loading' || app.status === 'none') {
    return <p className="text-base text-center min-h-14 flex items-center justify-center" role="status">{t(app.status === 'none' ? 'download.notYet' : 'common.loading')}</p>;
  }

  const ready = app.status === 'ready';
  return (
    <>
      <div className="flex flex-col gap-2 text-center">
        {ready ? (
          <a href={APK_URL} className={bigButton}>
            <Download className="w-5 h-5" aria-hidden="true" />
            {t('download.androidButton')}
          </a>
        ) : (
          <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className={bigButton}>
            {t('download.allVersions')}
            <ArrowUpRight className="w-5 h-5 rtl:-scale-x-100" aria-hidden="true" />
          </a>
        )}
        <Meta className="text-muted">
          {[t('download.androidNeeds'), ready && t('download.size').replace('{size}', num(app.megabytes, { maximumFractionDigits: 0 }))].filter(Boolean).join(' · ')}
        </Meta>
      </div>
      <Steps items={[t('download.androidStep1'), t('download.androidStep2'), t('download.androidStep3')]} />
      {ready && (app.isTest || app.hasZip) && (
        <More label={t('download.more')}>
          <div className="flex flex-col gap-3 text-sm text-secondary">
            {app.version && <p>{t('download.version').replace('{version}', digits(app.version))}</p>}
            {app.isTest && <p>{t('download.testNote')}</p>}
            {app.hasZip && (
              <p>
                {t('download.zipNote')}{' '}
                <a href={ZIP_URL} className="font-bold text-accent">{t('download.zipButton')}</a>
              </p>
            )}
          </div>
        </More>
      )}
    </>
  );
};

const Iphone = () => {
  const { t } = useLanguage();
  return (
    <>
      <Meta className="text-center text-muted">{t('download.iphoneNote')}</Meta>
      <Steps items={[t('download.iphoneStep1'), t('download.iphoneStep2'), t('download.iphoneStep3')]} />
    </>
  );
};

// Website only: how to get Life OS on a phone. Opens on the phone it is seen on.
export const DownloadApp = () => {
  const { t } = useLanguage();
  const [phone, setPhone] = useState(() => (isApple() ? 'iphone' : 'android'));
  if (isNativeApp) return <Navigate to="/dashboard" replace />;

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-6 pt-4 sm:pt-8">
      <header className="flex flex-col items-center gap-3 text-center">
        <Logo size={64} />
        <h1 className="font-heading text-[2rem] leading-[1.05] font-extrabold tracking-tight text-primary">{t('download.title')}</h1>
        <p className="text-base text-muted">{t('download.subtitle')}</p>
      </header>

      <Choices
        as="segment"
        value={phone}
        onChange={setPhone}
        options={[
          { value: 'android', label: t('download.android') },
          { value: 'iphone', label: t('download.iphone') },
        ]}
      />

      <Tile className="!gap-6">{phone === 'android' ? <Android /> : <Iphone />}</Tile>

      {!isPhone() && (
        <p className="text-sm text-center text-muted">
          {t('download.onPhone')} <bdi className="font-bold text-primary">{`${window.location.host}/download`}</bdi>
        </p>
      )}
    </div>
  );
};

export default DownloadApp;
