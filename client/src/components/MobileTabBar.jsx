import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Moon, Sprout, MoreHorizontal, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSpaceForPath, MORE_SPACE_IDS, MORE_PATHS } from '../config/navigation';

const LOG_SLOT = 2;
const LAST_SLOT = 4;
const DRAG_START_PX = 8;

const getActiveTab = (pathname) => {
  const space = getSpaceForPath(pathname);
  if (space) return MORE_SPACE_IDS.includes(space.id) ? 'more' : space.id;
  return MORE_PATHS.some((p) => pathname.startsWith(p)) ? 'more' : null;
};

// The tab under a dragged highlight. The middle slot is the Log button, so
// there the nearer tab beside it wins.
const slotAt = (position) => {
  const slot = Math.round(position);
  if (slot !== LOG_SLOT) return slot;
  return position < LOG_SLOT ? LOG_SLOT - 1 : LOG_SLOT + 1;
};

// Phones and small tablets: Today, Deen, Log, Growth, More. Body, Money,
// Journal, Insights and Settings live under More. One highlight moves between
// the tabs; it can also be dragged along the bar and let go on a tab.
export const MobileTabBar = ({ onOpenLog, isLogOpen = false }) => {
  const { t, isRTL } = useLanguage();
  const { pathname } = useLocation();
  const activeTab = getActiveTab(pathname);

  const tabs = [
    { id: 'today', path: '/dashboard', label: t('tabs.today', 'Today'), icon: Home },
    { id: 'deen', path: '/islamic', label: t('tabs.deen', 'Deen'), icon: Moon },
    { id: 'log' },
    { id: 'growth', path: '/habits', label: t('tabs.growth', 'Growth'), icon: Sprout },
    { id: 'more', path: '/more', label: t('tabs.more', 'More'), icon: MoreHorizontal },
  ];
  const activeSlot = tabs.findIndex((tab) => tab.id === activeTab);

  // { position, held }: where the highlight is while dragged (0 to 4). After
  // letting go it stays on the chosen tab until that page opens.
  const [drag, setDrag] = useState(null);
  const press = useRef(null);
  const trackRef = useRef(null);
  const blobRef = useRef(null);
  const previousSlot = useRef(activeSlot);

  const position = drag ? drag.position : activeSlot;
  const litSlot = drag ? slotAt(drag.position) : activeSlot;

  useEffect(() => setDrag(null), [pathname]);

  // The highlight stretches on its way to a new tab, more for a longer trip.
  useEffect(() => {
    const distance = Math.abs(litSlot - previousSlot.current);
    const cameFromNowhere = previousSlot.current < 0;
    previousSlot.current = litSlot;
    if (!distance || cameFromNowhere || litSlot < 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    blobRef.current?.animate?.(
      [
        { transform: 'none' },
        { transform: `scale(${1 + distance * 0.09}, 0.86)`, offset: 0.35 },
        { transform: 'none' },
      ],
      { duration: 420, easing: 'ease-out' },
    );
  }, [litSlot]);

  const positionOf = (clientX) => {
    const box = trackRef.current.getBoundingClientRect();
    const fromStart = isRTL ? box.right - clientX : clientX - box.left;
    return Math.min(LAST_SLOT, Math.max(0, (fromStart / box.width) * tabs.length - 0.5));
  };

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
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
    const slot = slotAt(positionOf(event.clientX));
    if (slot === activeSlot) {
      setDrag(null);
      return;
    }
    setDrag({ position: slot, held: false });
    // A real link click, so the page morph runs as it does for a tap.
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
        data-held={drag?.held || undefined}
        style={{ '--tab-position': Math.max(0, position) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <li className="tab-highlight" data-hidden={position < 0 || undefined} role="presentation" aria-hidden="true">
          <span ref={blobRef} />
        </li>
        {tabs.map((tab, slot) => {
          if (tab.id === 'log') {
            return (
              <li key="log" className="flex justify-center">
                <button
                  type="button"
                  onClick={onOpenLog}
                  className="tab-log"
                  data-open={isLogOpen || undefined}
                  aria-haspopup="dialog"
                  aria-expanded={isLogOpen}
                  aria-label={t('log.title', 'Log something')}
                >
                  <Plus className="w-7 h-7" strokeWidth={2.4} aria-hidden="true" />
                </button>
              </li>
            );
          }
          const Icon = tab.icon;
          return (
            <li key={tab.id} className="min-w-0">
              <Link
                to={tab.path}
                draggable={false}
                data-slot={slot}
                data-lit={litSlot === slot || undefined}
                aria-current={activeSlot === slot ? 'page' : undefined}
                className="tab-item"
              >
                <Icon className="tab-icon" strokeWidth={2.2} aria-hidden="true" />
                <span className="text-xs leading-normal font-bold truncate max-w-full">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileTabBar;
