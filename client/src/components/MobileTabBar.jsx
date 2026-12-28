import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Moon, Sprout, MoreHorizontal, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSpaceForPath, MORE_SPACE_IDS, MORE_PATHS } from '../config/navigation';

const LOG_SLOT = 2;
const LAST_SLOT = 4;
const OFF_BAR = -2; // no tab is open: the dip waits outside the screen
const DRAG_START_PX = 8;

const getActiveTab = (pathname) => {
  const space = getSpaceForPath(pathname);
  if (space) return MORE_SPACE_IDS.includes(space.id) ? 'more' : space.id;
  return MORE_PATHS.some((p) => pathname.startsWith(p)) ? 'more' : null;
};

// Phones and small tablets: Today, Deen, Log, Growth, More. Body, Money,
// Journal, Insights and Settings live under More. The bar has a dip that slides
// to the open tab, with that tab's icon in a circle above it. The circle can
// also be dragged along the bar and let go on a tab.
export const MobileTabBar = ({ onOpenLog, isLogOpen = false }) => {
  const { t, isRTL } = useLanguage();
  const { pathname } = useLocation();
  const activeTab = getActiveTab(pathname);

  const tabs = [
    { id: 'today', path: '/dashboard', label: t('tabs.today', 'Today'), icon: Home },
    { id: 'deen', path: '/islamic', label: t('tabs.deen', 'Deen'), icon: Moon },
    { id: 'log', label: t('log.button', 'Add'), icon: Plus },
    { id: 'growth', path: '/habits', label: t('tabs.growth', 'Growth'), icon: Sprout },
    { id: 'more', path: '/more', label: t('tabs.more', 'More'), icon: MoreHorizontal },
  ];
  const activeSlot = tabs.findIndex((tab) => tab.id === activeTab);

  const restingSlot = isLogOpen ? LOG_SLOT : activeSlot;

  // { position, held }: where the circle is while dragged (0 to 4). After
  // letting go it stays on the chosen tab until that page opens.
  const [drag, setDrag] = useState(null);
  const press = useRef(null);
  const trackRef = useRef(null);
  const circleRef = useRef(null);
  const previousSlot = useRef(restingSlot);

  const position = drag ? drag.position : restingSlot;
  const litSlot = Math.round(position);
  const held = Boolean(drag?.held);

  useEffect(() => setDrag(null), [pathname]);

  // On its way to a new tab the circle sinks behind the bar and comes up again
  // with the new icon. Under a finger it stays up.
  useEffect(() => {
    const from = previousSlot.current;
    previousSlot.current = litSlot;
    if (held || from === litSlot || from < 0 || litSlot < 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    circleRef.current?.animate?.(
      [
        { transform: 'none', easing: 'cubic-bezier(0.4, 0, 1, 1)' },
        { transform: 'translateY(3.75rem) scale(0.8)', offset: 0.42, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.25)' },
        { transform: 'none' },
      ],
      { duration: 480 },
    );
  }, [litSlot, held]);

  const positionOf = (clientX) => {
    const box = trackRef.current.getBoundingClientRect();
    const fromStart = isRTL ? box.right - clientX : clientX - box.left;
    return Math.min(LAST_SLOT, Math.max(0, (fromStart / box.width) * tabs.length - 0.5));
  };

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    press.current = { x: event.clientX, dragging: false };
  };

  const onPointerMove = (event) => {
    if (!press.current || !event.isPrimary) return;
    if (!press.current.dragging) {
      if (Math.abs(event.clientX - press.current.x) < DRAG_START_PX) return;
      press.current.dragging = true;
      trackRef.current.setPointerCapture(event.pointerId);
    }
    setDrag({ position: positionOf(event.clientX), held: true });
  };

  const onPointerUp = (event) => {
    const wasDragging = press.current?.dragging;
    press.current = null;
    if (!wasDragging) return;
    const slot = Math.round(positionOf(event.clientX));
    // The add sheet opens on this page, so there the circle needs no holding.
    setDrag(slot === activeSlot || slot === LOG_SLOT ? null : { position: slot, held: false });
    if (slot === activeSlot) return;
    // A real click, so the page morph runs as it does for a tap.
    trackRef.current.querySelector(`[data-slot="${slot}"]`)?.click();
  };

  const onPointerCancel = () => {
    press.current = null;
    setDrag(null);
  };

  return (
    <nav className="mobile-tab-bar lg:hidden" aria-label={t('tabs.label', 'Main')}>
      <ul
        ref={trackRef}
        className="tab-track"
        data-held={held || undefined}
        style={{ '--tab-position': position < 0 ? OFF_BAR : position }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <li className="tab-slider" role="presentation" aria-hidden="true">
          <span ref={circleRef} className="tab-circle">
            {tabs.map(({ id, icon: Icon }, slot) => (
              <Icon key={id} data-lit={litSlot === slot || undefined} data-open={(id === 'log' && isLogOpen) || undefined} strokeWidth={2.3} />
            ))}
          </span>
        </li>
        {/* The bar itself: one shape with a dip in it, moved sideways. */}
        <li className="tab-slider tab-shape" role="presentation" aria-hidden="true">
          <svg viewBox="0 0 122 40">
            <path d="M0 0C18 0 26 8 33 19C40 31 48 38 61 38C74 38 82 31 89 19C96 8 104 0 122 0V160H0Z" />
          </svg>
        </li>
        {tabs.map((tab, slot) => {
          const Icon = tab.icon;
          const shared = {
            'data-slot': slot,
            'data-lit': litSlot === slot || undefined,
            className: 'tab-item',
          };
          const content = (
            <>
              <Icon className="tab-icon" strokeWidth={2.2} aria-hidden="true" />
              <span className="tab-label">{tab.label}</span>
            </>
          );
          return (
            <li key={tab.id} className="min-w-0">
              {tab.id === 'log' ? (
                <button type="button" onClick={onOpenLog} aria-haspopup="dialog" aria-expanded={isLogOpen} {...shared}>
                  {content}
                </button>
              ) : (
                <Link to={tab.path} draggable={false} aria-current={activeSlot === slot ? 'page' : undefined} {...shared}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileTabBar;
