import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import api from '../utils/api';
import { PAPER_WIDTH, decodeInk, drawItem, inkRange, isText, loadTextFont } from '../utils/ink';
import { Logo } from './Logo';

const EDGE = 24;
// Safari shows nothing at all when a canvas has more pixels than this.
const MAX_PIXELS = 12_000_000;

// Saved handwriting, as wide as its place. Long pages show their start, and the
// rest on request.
export const InkPreview = ({ ink, label, maxHeight = 320 }) => {
  const { t } = useLanguage();
  const { effectiveTheme } = useTheme();
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const strokes = useMemo(() => decodeInk(ink), [ink]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  const { top, bottom } = useMemo(() => inkRange(strokes), [strokes]);
  const scale = width / PAPER_WIDTH;
  const height = Math.ceil((bottom - top + EDGE * 2) * scale);
  const long = height > maxHeight + 40;
  const shown = long && !open ? maxHeight : height;

  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    loadTextFont(strokes).then((ready) => ready && setFontReady(true));
  }, [strokes]);

  useEffect(() => {
    if (!width || !shown) return;
    const canvas = canvasRef.current;
    const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (width * shown)));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(shown * density);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(density * scale, 0, 0, density * scale, 0, (EDGE - top) * density * scale);
    for (const item of strokes) drawItem(ctx, item, effectiveTheme);
  }, [strokes, width, shown, scale, top, effectiveTheme, fontReady]);

  const questions = strokes.filter(isText).map((item) => item.lines.join(' '));

  return (
    <div ref={boxRef} className="min-w-0">
      <canvas ref={canvasRef} role="img" aria-label={[label, ...questions].join('. ')} className="block w-full" style={{ height: shown }} />
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="relative z-10 text-[13px] font-semibold text-accent cursor-pointer">
          {t(open ? 'logs.less' : 'logs.more')}
        </button>
      )}
    </div>
  );
};

// Handwriting is not in the list of entries, because it is large. It is loaded
// per entry and kept until that entry changes.
const loaded = new Map();

export const loadInk = async (entry) => {
  if (entry.ink !== undefined) return entry.ink; // a guest's, never sent
  const saved = loaded.get(entry._id);
  if (saved && saved.updatedAt === entry.updatedAt) return saved.ink;
  const { data } = await api.get(`/journal/${entry._id}/ink`);
  loaded.set(entry._id, { updatedAt: entry.updatedAt, ink: data.ink });
  return data.ink;
};

// The handwriting of an entry in the list, loaded when it comes into view.
export const EntryInk = ({ entry, label }) => {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const [ink, setInk] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([seen]) => seen.isIntersecting && setNear(true), { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near || failed) return undefined;
    let current = true;
    loadInk(entry).then(
      (text) => current && setInk(text),
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [near, failed, entry]);

  return (
    <div ref={ref} className="mt-1 min-h-10">
      {ink ? (
        <InkPreview ink={ink} label={label} />
      ) : failed ? (
        <InkLoadFailed onRetry={() => setFailed(false)} />
      ) : (
        ink === null && <Logo size="xs" loading />
      )}
    </div>
  );
};

export const InkLoadFailed = ({ onRetry }) => {
  const { t } = useLanguage();
  return (
    <p className="text-sm text-secondary">
      {t('journal.ink.loadFailed')}{' '}
      <button type="button" onClick={onRetry} className="relative z-10 font-semibold text-accent cursor-pointer">
        {t('journal.ink.retry')}
      </button>
    </p>
  );
};
