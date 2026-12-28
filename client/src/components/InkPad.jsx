import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eraser, Hand, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  INK_COLORS, INK_SIZES, LINE_HEIGHT, MAX_INK, PAPER_WIDTH,
  decodeInk, drawItem, drawStroke, encodeInk, inkRange, isText, loadTextFont, measureText, strokeLength, strokeTouches, withQuestion,
} from '../utils/ink';
import { Button } from './Button';
import { Modal } from './Modal';

const SETTINGS_KEY = 'lifeos_ink';
const ERASER_RADIUS = 14;
const MIN_STEP = 1.5; // Points closer together than this add nothing.
const MAX_POINTS = 2000; // A longer line goes on as a new stroke.
const LONGEST_STROKE = 40_000; // Room such a stroke may need when saved.
const PALM_MS = 500; // The hand often lifts a little after the pen.
const PAN_START = 8;
const UNDO_STEPS = 100;

const readSettings = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    return {
      color: Object.hasOwn(INK_COLORS, saved.color) ? saved.color : 'black',
      size: Object.hasOwn(INK_SIZES, saved.size) ? saved.size : 'medium',
      // Fingers write until a pen is used, or until they are switched off.
      finger: saved.finger !== false,
      penSeen: saved.penSeen === true,
    };
  } catch {
    return { color: 'black', size: 'medium', finger: true, penSeen: false };
  }
};

const Tool = ({ label, icon: Icon, children, ...rest }) => (
  <button type="button" className="ink-tool" aria-label={label} title={label} {...rest}>
    {Icon ? <Icon className="w-5 h-5" aria-hidden="true" /> : children}
  </button>
);

/*
 * A lined page over the whole screen. The pen writes and fingers move the page;
 * the hand resting on the screen while the pen writes is ignored. The page goes
 * on for as long as there is writing. A `question` is printed on the page, under
 * what was written before. `onDone` gets the ink, or null when
 * nothing was changed.
 */
export const InkPad = ({ ink, question = '', onDone }) => {
  const { t } = useLanguage();
  const { effectiveTheme } = useTheme();
  const [settings, setSettings] = useState(readSettings);
  const [tool, setTool] = useState('pen');
  const [full, setFull] = useState(false);
  const [firstStrokes] = useState(() => withQuestion(decodeInk(ink), question, measureText));
  // What is on the page, and the pages before and after it for undo and redo.
  const [page, setPage] = useState({ strokes: firstStrokes, undo: [], redo: [] });

  const canvasRef = useRef(null);
  const padRef = useRef(null);
  const latest = useRef({});
  // Before the next touch, or the first stroke would still use the old tool.
  useLayoutEffect(() => {
    latest.current = { settings, tool, theme: effectiveTheme };
  });

  const choose = useCallback((change) => {
    setSettings((now) => {
      const next = { ...now, ...change };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Drawing happens outside React: a pen reports up to 240 points a second.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const ranges = new WeakMap();
    const lengths = new WeakMap();
    let strokes = firstStrokes;
    let undo = [];
    let redo = [];
    let view = { width: 0, height: 0, scale: 1, density: 1, line: '', thumb: '' };
    let scroll = null; // Set once the size of the page is known.
    let frame = 0;
    let glide = 0;
    let stroke = null; // { id, type, color, size, points }
    let eraser = null; // { id, type, x, y, before }
    let penUp = -Infinity;
    const fingers = new Map();

    const rangeOf = (s) => {
      if (!ranges.has(s)) ranges.set(s, inkRange([s]));
      return ranges.get(s);
    };
    const lengthOf = (s) => {
      if (!lengths.has(s)) lengths.set(s, strokeLength(s));
      return lengths.get(s);
    };
    const bottomOf = () => strokes.reduce((most, s) => Math.max(most, rangeOf(s).bottom), 0);
    // Always leaves most of a screen of empty lines under the writing.
    const maxScroll = () => Math.max(0, bottomOf() - (view.height / view.scale) * 0.3);
    const colorOf = (s) => INK_COLORS[s.color][latest.current.theme || 'light'];

    const setTransform = () => {
      const k = view.density * view.scale;
      ctx.setTransform(k, 0, 0, k, 0, -scroll * k);
    };

    const draw = () => {
      frame = 0;
      const shown = view.height / view.scale;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setTransform();
      ctx.strokeStyle = view.line;
      ctx.lineWidth = 1 / view.scale;
      ctx.beginPath();
      for (let y = Math.max(2, Math.ceil(scroll / LINE_HEIGHT)) * LINE_HEIGHT; y < scroll + shown; y += LINE_HEIGHT) {
        ctx.moveTo(0, y);
        ctx.lineTo(PAPER_WIDTH, y);
      }
      ctx.stroke();
      for (const s of strokes) {
        const { top, bottom } = rangeOf(s);
        if (bottom + 10 < scroll || top - 10 > scroll + shown) continue;
        drawItem(ctx, s, latest.current.theme || 'light');
      }
      if (stroke) drawStroke(ctx, stroke, colorOf(stroke));

      const end = maxScroll();
      if (end > 0) {
        const size = Math.max(40, (view.height * shown) / (end + shown));
        ctx.setTransform(view.density, 0, 0, view.density, 0, 0);
        ctx.fillStyle = view.thumb;
        ctx.fillRect(view.width - 5, (view.height - size) * (scroll / end), 3, size);
      }
    };
    const redraw = () => {
      frame ||= requestAnimationFrame(draw);
    };

    const scrollTo = (y) => {
      const next = Math.min(maxScroll(), Math.max(0, y));
      const moved = next !== scroll;
      scroll = next;
      if (moved) redraw();
      return moved;
    };
    const stopGlide = () => {
      cancelAnimationFrame(glide);
      glide = 0;
    };
    const startGlide = (speed) => {
      stopGlide();
      let last = performance.now();
      const step = (now) => {
        const passed = now - last;
        last = now;
        const moved = scrollTo(scroll - (speed * passed) / view.scale);
        speed *= 0.997 ** passed;
        glide = moved && Math.abs(speed) > 0.02 ? requestAnimationFrame(step) : 0;
      };
      glide = requestAnimationFrame(step);
    };

    const publish = () => setPage({ strokes, undo, redo });
    const change = (next, before = strokes) => {
      undo = [...undo, before].slice(-UNDO_STEPS);
      redo = [];
      strokes = next;
      setFull(false);
      publish();
      redraw();
    };

    // The canvas can't move while the pen is down, so its place is kept.
    let box = canvas.getBoundingClientRect();
    const at = (e) => [(e.clientX - box.left) / view.scale, (e.clientY - box.top) / view.scale + scroll];
    const pressureOf = (e) => (e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5);

    const endStroke = () => {
      if (!stroke) return;
      const { color, size, points } = stroke;
      stroke = null;
      change([...strokes, { color, size, points }]);
    };

    const startStroke = (e) => {
      if (strokes.reduce((sum, s) => sum + lengthOf(s), 0) > MAX_INK - LONGEST_STROKE) {
        setFull(true);
        return;
      }
      const { color, size } = latest.current.settings;
      stroke = { id: e.pointerId, type: e.pointerType, color, size: INK_SIZES[size], points: [...at(e), pressureOf(e)] };
      setTransform();
      drawStroke(ctx, stroke, colorOf(stroke));
    };

    const extendStroke = (events) => {
      const { points } = stroke;
      const from = points.length / 3;
      for (const e of events) {
        const [x, y] = at(e);
        const n = points.length;
        if (Math.hypot(x - points[n - 3], y - points[n - 2]) < MIN_STEP) continue;
        points.push(Math.min(PAPER_WIDTH, Math.max(0, x)), Math.max(0, y), pressureOf(e));
      }
      if (points.length / 3 === from) return;
      setTransform();
      drawStroke(ctx, stroke, colorOf(stroke), from);
      if (points.length / 3 > MAX_POINTS) {
        const { id, type, color, size } = stroke;
        endStroke();
        stroke = { id, type, color, size, points: points.slice(-3) };
      }
    };

    const erase = (events) => {
      const before = strokes;
      for (const e of events) {
        const [x, y] = at(e);
        const steps = Math.max(1, Math.ceil(Math.hypot(x - eraser.x, y - eraser.y) / ERASER_RADIUS));
        for (let i = 1; i <= steps; i += 1) {
          const px = eraser.x + ((x - eraser.x) * i) / steps;
          const py = eraser.y + ((y - eraser.y) * i) / steps;
          strokes = strokes.filter((s) => {
            if (isText(s)) return true; // Printed, like the lines.
            const { top, bottom } = rangeOf(s);
            return py < top - 20 || py > bottom + 20 || !strokeTouches(s, px, py, ERASER_RADIUS);
          });
        }
        eraser.x = x;
        eraser.y = y;
      }
      if (strokes !== before && strokes.length !== before.length) redraw();
    };

    const endEraser = () => {
      if (!eraser) return;
      const { before } = eraser;
      eraser = null;
      if (strokes.length !== before.length) change(strokes, before);
      else strokes = before;
    };

    const begin = (e) => {
      box = canvas.getBoundingClientRect();
      // The other end of the pen, or its side button, erases.
      const erases = latest.current.tool === 'eraser' || (e.pointerType === 'pen' && (e.buttons & 34) !== 0);
      if (erases) {
        const [x, y] = at(e);
        eraser = { id: e.pointerId, type: e.pointerType, x, y, before: strokes };
        erase([e]);
      } else {
        startStroke(e);
      }
    };

    const isBusyWithPen = () => stroke?.type === 'pen' || eraser?.type === 'pen';

    const dropTouch = () => {
      if (stroke?.type === 'touch') {
        stroke = null;
        redraw();
      }
      if (eraser?.type === 'touch') endEraser();
    };

    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stopGlide();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone.
      }
      if (e.pointerType !== 'touch') {
        if (stroke || eraser) dropTouch();
        if (stroke || eraser) return;
        // Whatever is touching the screen now is the hand that holds the pen.
        for (const finger of fingers.values()) finger.ignored = true;
        if (e.pointerType === 'pen' && !latest.current.settings.penSeen) choose({ finger: false, penSeen: true });
        begin(e);
        return;
      }
      const ignored = isBusyWithPen() || e.timeStamp - penUp < PALM_MS;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, startY: e.clientY, ignored, speed: 0, time: e.timeStamp, pans: false });
      if (ignored || !latest.current.settings.finger) return;
      const active = [...fingers.values()].filter((f) => !f.ignored);
      if (active.length === 1) begin(e);
      else dropTouch(); // Two fingers move the page.
    };

    const onMove = (e) => {
      const events = e.getCoalescedEvents?.() || [];
      if (!events.length) events.push(e);
      if (stroke?.id === e.pointerId) return extendStroke(events);
      if (eraser?.id === e.pointerId) return erase(events);

      const finger = fingers.get(e.pointerId);
      if (!finger || finger.ignored) return undefined;
      const active = [...fingers.values()].filter((f) => !f.ignored);
      if (latest.current.settings.finger && active.length < 2) return undefined;
      if (!finger.pans) {
        if (Math.abs(e.clientY - finger.startY) < PAN_START) return undefined;
        finger.pans = true;
        finger.y = e.clientY;
      }
      const by = (e.clientY - finger.y) / active.length;
      const passed = Math.max(1, e.timeStamp - finger.time);
      finger.speed = finger.speed * 0.6 + (by / passed) * 0.4;
      finger.y = e.clientY;
      finger.time = e.timeStamp;
      scrollTo(scroll - by / view.scale);
      return undefined;
    };

    const onUp = (e) => {
      const isPen = e.pointerType === 'pen';
      if (stroke?.id === e.pointerId) {
        // A touch the system took over (a gesture) was not writing.
        if (e.type === 'pointercancel' && !isPen) dropTouch();
        else endStroke();
        if (isPen) penUp = e.timeStamp;
      } else if (eraser?.id === e.pointerId) {
        endEraser();
        if (isPen) penUp = e.timeStamp;
      }
      const finger = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      if (finger?.pans && !finger.ignored && !fingers.size && e.type === 'pointerup' && e.timeStamp - finger.time < 60) {
        startGlide(finger.speed);
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      if (stroke || eraser) return;
      stopGlide();
      scrollTo(scroll + (e.deltaY * (e.deltaMode === 1 ? 24 : 1)) / view.scale);
    };
    // Safari would select text, magnify or turn writing into typed text.
    const block = (e) => e.preventDefault();

    const step = (back) => {
      if (stroke || eraser) return;
      const from = back ? undo : redo;
      if (!from.length) return;
      const next = from[from.length - 1];
      if (back) {
        undo = undo.slice(0, -1);
        redo = [...redo, strokes];
      } else {
        redo = redo.slice(0, -1);
        undo = [...undo, strokes];
      }
      strokes = next;
      setFull(false);
      publish();
      scrollTo(scroll);
      redraw();
    };

    padRef.current = {
      undo: () => step(true),
      redo: () => step(false),
      clear: () => {
        if (strokes.every(isText)) return;
        change(strokes.filter(isText));
        scrollTo(0);
      },
      restyle: () => {
        const style = getComputedStyle(canvas);
        view.line = style.getPropertyValue('--color-border');
        view.thumb = style.getPropertyValue('--color-border-hover');
        redraw();
      },
      // The ink, or null when the page is as it was.
      result: () => {
        endStroke();
        endEraser();
        return strokes === firstStrokes ? null : encodeInk(strokes);
      },
    };

    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      if (!width || !height) return;
      const density = window.devicePixelRatio || 1;
      view = { ...view, width, height, density, scale: width / PAPER_WIDTH };
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      box = canvas.getBoundingClientRect();
      if (scroll === null) {
        const asked = question && firstStrokes.findLast(isText);
        scroll = asked ? Math.max(0, asked.y - 2 * LINE_HEIGHT) : 0;
      }
      scroll = Math.min(scroll, maxScroll());
      draw(); // Right away: a resized canvas is empty.
    });
    observer.observe(canvas);
    padRef.current.restyle();
    loadTextFont(firstStrokes).then((ready) => ready && redraw());

    const listeners = [
      ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp],
      ['wheel', onWheel], ['touchstart', block], ['touchmove', block], ['contextmenu', block],
    ];
    for (const [type, listener] of listeners) canvas.addEventListener(type, listener, { passive: false });
    return () => {
      for (const [type, listener] of listeners) canvas.removeEventListener(type, listener);
      observer.disconnect();
      cancelAnimationFrame(frame);
      stopGlide();
    };
  }, [firstStrokes, question, choose]);

  useEffect(() => {
    padRef.current.restyle();
  }, [effectiveTheme]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) padRef.current.redo();
      else padRef.current.undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const finish = () => onDone(padRef.current.result());

  const bar = (
    <div className="ink-bar" data-untracked>
      <div className="ink-tools no-scrollbar">
        <div className="ink-group" role="group" aria-label={t('journal.ink.tools')}>
          <Tool label={t('journal.ink.pen')} icon={PenLine} aria-pressed={tool === 'pen'} onClick={() => setTool('pen')} />
          <Tool label={t('journal.ink.eraser')} icon={Eraser} aria-pressed={tool === 'eraser'} onClick={() => setTool('eraser')} />
        </div>
        <div className="ink-group" role="group" aria-label={t('journal.ink.colour')}>
          {Object.entries(INK_COLORS).map(([color, shades]) => (
            <Tool
              key={color}
              label={t(`journal.ink.${color}`)}
              aria-pressed={settings.color === color}
              onClick={() => {
                choose({ color });
                setTool('pen');
              }}
            >
              <span className="w-6 h-6 rounded-full" style={{ background: shades[effectiveTheme] }} aria-hidden="true" />
            </Tool>
          ))}
        </div>
        <div className="ink-group" role="group" aria-label={t('journal.ink.thickness')}>
          {Object.entries(INK_SIZES).map(([size, width]) => (
            <Tool
              key={size}
              label={t(`journal.ink.${size}`)}
              aria-pressed={settings.size === size}
              onClick={() => {
                choose({ size });
                setTool('pen');
              }}
            >
              <span className="w-5 rounded-full bg-current" style={{ height: width }} aria-hidden="true" />
            </Tool>
          ))}
        </div>
        <div className="ink-group">
          <Tool label={t('journal.ink.undo')} icon={Undo2} disabled={!page.undo.length} onClick={() => padRef.current.undo()} />
          <Tool label={t('journal.ink.redo')} icon={Redo2} disabled={!page.redo.length} onClick={() => padRef.current.redo()} />
          <Tool label={t('journal.ink.clear')} icon={Trash2} disabled={page.strokes.every(isText)} onClick={() => padRef.current.clear()} />
          <Tool label={t('journal.ink.finger')} icon={Hand} aria-pressed={settings.finger} onClick={() => choose({ finger: !settings.finger, penSeen: true })} />
        </div>
      </div>
      <Button size="lg" onClick={finish}>{t('journal.ink.done')}</Button>
    </div>
  );

  return (
    <Modal isOpen onClose={finish} title={t('journal.ink.page')} size="full" header={bar}>
      <div className="ink-desk">
        <div className="ink-paper">
          <canvas ref={canvasRef} role="img" aria-label={t('journal.ink.page')} />
          {page.strokes.every(isText) && (
            <p className="absolute inset-x-6 top-1/3 text-center text-base text-muted pointer-events-none">
              {t(settings.finger ? 'journal.ink.hintFinger' : 'journal.ink.hintPen')}
            </p>
          )}
          {full && (
            <p role="alert" className="absolute inset-x-6 bottom-6 mx-auto w-fit px-4 py-2 rounded-full bg-[var(--tone-coral-bg)] text-sm font-semibold text-[var(--tone-coral-fg)] pointer-events-none">
              {t('journal.ink.full')}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
