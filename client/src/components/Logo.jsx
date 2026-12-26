import React from 'react';

const SIZES = { xs: 20, sm: 28, md: 38, lg: 48, xl: 64, '2xl': 88 };

/**
 * The Life OS mark: an L holding a ring, the O. The same shapes are used in
 * public/favicon.svg and in the Android and iOS icons, so change them together.
 *
 * @param {Object} props
 * @param {'xs'|'sm'|'md'|'lg'|'xl'|'2xl'|number} [props.size='md'] - Named size or pixels
 * @param {'tile'|'color'|'mono'} [props.variant] - On its indigo tile, in brand colours without
 *   the tile, or in the surrounding text colour. Defaults to 'mono' while loading, else 'tile'.
 * @param {boolean} [props.loading=false] - A dot runs round and closes into the ring, on repeat
 * @param {string} [props.className='']
 */
export const Logo = ({ size = 'md', loading = false, variant = loading ? 'mono' : 'tile', className = '' }) => {
  const pixels = typeof size === 'number' ? size : SIZES[size] || SIZES.md;
  const isTile = variant === 'tile';

  return (
    <svg
      viewBox={isTile ? '0 0 64 64' : '9 8.75 46 46'}
      width={pixels}
      height={pixels}
      fill="none"
      aria-hidden="true"
      className={`logo logo--${variant} ${loading ? 'logo--loading' : ''} shrink-0 select-none ${className}`}
    >
      {isTile && <rect width="64" height="64" rx="17" fill="#4B3FD1" />}
      <path className="logo-l" d="M18.5 15V33.5A15 15 0 0 0 33.5 48.5H45.5" strokeWidth="8" strokeLinecap="round" />
      {loading && <circle className="logo-ring logo-track" cx="38" cy="29" r="8.25" strokeWidth="6.5" />}
      <circle
        className="logo-ring logo-lap"
        cx="38"
        cy="29"
        r="8.25"
        strokeWidth="6.5"
        strokeLinecap="round"
        pathLength="100"
        transform="rotate(-90 38 29)"
      />
    </svg>
  );
};

export default Logo;
