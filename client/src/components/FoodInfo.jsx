import React, { useState } from 'react';
import { Utensils } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const SIZES = { sm: 'w-10 h-10 rounded-[12px]', md: 'w-14 h-14 rounded-[16px]', lg: 'w-24 h-24 rounded-[20px]' };

/** A photo, or a plain icon when there is none or it cannot be loaded. The name is always next to it. */
export const Thumb = ({ photo, icon: Icon, size = 'sm' }) => {
  const [broken, setBroken] = useState('');
  if (photo && broken !== photo.url) {
    return (
      <img
        src={photo.url}
        alt=""
        loading="lazy"
        onError={() => setBroken(photo.url)}
        className={`${SIZES[size]} shrink-0 object-cover bg-subtle`}
      />
    );
  }
  return (
    <span className={`${SIZES[size]} shrink-0 bg-surface text-muted flex items-center justify-center`}>
      <Icon className="w-4 h-4" aria-hidden="true" />
    </span>
  );
};

export const FoodThumb = (props) => <Thumb icon={Utensils} {...props} />;

/** Who took a photo (the licences ask for that). */
export const PhotoCredit = ({ photo, label }) => {
  if (!photo) return null;
  const [before, after] = label.split('{x}');
  return (
    <p>
      {before}
      <a href={photo.page} target="_blank" rel="noopener noreferrer" className="underline">
        <bdi>{[photo.artist, photo.licence].filter(Boolean).join(', ')}</bdi>
      </a>
      {after}
    </p>
  );
};

/** Where a food's numbers come from, and who took its photo. */
export const FoodSource = ({ table, photo }) => {
  const { t } = useLanguage();
  return (
    <div className="text-xs text-muted space-y-0.5 min-w-0">
      {table && <p>{t('foodInfo.source').replace('{x}', t(`foodInfo.${table}`))}</p>}
      <PhotoCredit photo={photo} label={t(photo?.similar ? 'foodInfo.similarPhotoBy' : 'foodInfo.photoBy')} />
    </div>
  );
};
