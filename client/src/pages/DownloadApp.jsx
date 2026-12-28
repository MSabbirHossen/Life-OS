import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowUpRight, Download, FileArchive } from 'lucide-react';
import { BentoHeader, Meta, Tile } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { APK_URL, RELEASES_URL, ZIP_URL, findAndroidApp } from '../config/appDownload';
import { useLanguage } from '../context/LanguageContext';
import { isNativeApp } from '../utils/platform';

const Steps = ({ items }) => {
  const { num } = useLanguage();
  return (
    <ol className="m-0 p-0 list-none flex flex-col gap-3">
      {items.map((text, i) => (
        <li key={text} className="flex items-start gap-3 text-[15px] leading-relaxed">
          <span className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 shrink-0 flex items-center justify-center text-[13px] font-bold" aria-hidden="true">
            {num(i + 1)}
          </span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
};

const AndroidDownload = () => {
  const { t, num, digits } = useLanguage();
  const [app, setApp] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    findAndroidApp().then((found) => active && setApp(found));
    return () => {
      active = false;
    };
  }, []);

  const steps = <Steps items={[t('download.androidStep1'), t('download.androidStep2'), t('download.androidStep3')]} />;

  if (app.status === 'ready') {
    return (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <a href={APK_URL} className={`${pill.base} ${pill.primary} no-underline`}>
            <Download className="w-4 h-4" aria-hidden="true" />
            {t('download.androidButton')}
          </a>
          {app.hasZip && (
            <a href={ZIP_URL} className={`${pill.base} ${pill.surface} no-underline`}>
              <FileArchive className="w-4 h-4" aria-hidden="true" />
              {t('download.zipButton')}
            </a>
          )}
          <Meta>
            {app.version && `${t('download.version').replace('{version}', digits(app.version))} · `}
            {t('download.size').replace('{size}', num(app.megabytes, { maximumFractionDigits: 0 }))}
          </Meta>
        </div>
        {app.isTest && <p className="text-[15px] font-semibold leading-relaxed">{t('download.testNote')}</p>}
        {steps}
        {app.hasZip && <Meta>{t('download.zipNote')}</Meta>}
      </>
    );
  }

  if (app.status === 'unknown') {
    return (
      <>
        <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className={`${pill.base} ${pill.primary} no-underline self-start`}>
          {t('download.allVersions')}
          <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />
        </a>
        {steps}
      </>
    );
  }

  return (
    <p className="text-[15px] font-semibold min-h-11 flex items-center" role="status">
      {app.status === 'none' ? t('download.notYet') : t('common.loading')}
    </p>
  );
};

// Website only: how to get Life OS on a phone.
export const DownloadApp = () => {
  const { t } = useLanguage();
  if (isNativeApp) return <Navigate to="/dashboard" replace />;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <BentoHeader title={t('download.title')} subtitle={t('download.subtitle')} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        <Tile tone="indigo" title={t('download.android')}>
          <Meta className="-mt-3">{t('download.androidNeeds')}</Meta>
          <AndroidDownload />
        </Tile>
        <Tile title={t('download.iphone')}>
          <Meta className="-mt-3">{t('download.iphoneNote')}</Meta>
          <Steps items={[t('download.iphoneStep1'), t('download.iphoneStep2'), t('download.iphoneStep3')]} />
        </Tile>
      </div>
    </div>
  );
};

export default DownloadApp;
