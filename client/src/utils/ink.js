// Handwriting. The paper is PAPER_WIDTH units wide on every screen and has no
// end, so a page written on a tablet looks the same on a phone.
//
// A stroke is { color, size, points }, with points as [x, y, pressure, ...].
// A question printed on the page is { lines, y, rtl }: its lines of text as they
// were first broken, the first one standing on the ruled line at `y`.
export const PAPER_WIDTH = 1000;
export const LINE_HEIGHT = 56;
// Keep in step with MAX_INK in server/controllers/journalController.js.
export const MAX_INK = 900_000;

export const INK_SIZES = { thin: 2.5, medium: 4, thick: 7 };
// Saved by name, so ink stays readable on light and dark paper.
export const INK_COLORS = {
  black: { light: '#1D1A2E', dark: '#F4F2FB' },
  blue: { light: '#2456C8', dark: '#8DB4FF' },
  red: { light: '#C62F3B', dark: '#FF9A9A' },
  green: { light: '#0F7A50', dark: '#7FDCAE' },
};

const TEXT_COLOR = { light: '#3529A8', dark: '#C9C2FB' };
const TEXT_FONT = "600 34px 'DM Sans', SolaimanLipi, 'Noto Naskh Arabic', sans-serif";
const TEXT_EDGE = 40;
const TEXT_WIDTH = PAPER_WIDTH - TEXT_EDGE * 2;

export const isText = (item) => Boolean(item.lines);

// Positions are kept to a quarter of a unit and pressure to a hundredth, as the
// difference from the point before: that keeps the numbers short.
const SCALE = [4, 4, 100];

const packPoints = (points) => {
  const last = [0, 0, 0];
  return points.map((value, i) => {
    const axis = i % 3;
    const now = Math.round(value * SCALE[axis]);
    const step = now - last[axis];
    last[axis] = now;
    return step;
  });
};

const unpackPoints = (steps) => {
  const last = [0, 0, 0];
  return steps.map((step, i) => {
    const axis = i % 3;
    last[axis] += step;
    return last[axis] / SCALE[axis];
  });
};

const packStroke = ({ color, size, points }) => [color, size, packPoints(points)];

const packText = ({ y, lines, rtl }) => [y, lines, rtl ? 1 : 0];

export const strokeLength = (item) => JSON.stringify(isText(item) ? packText(item) : packStroke(item)).length + 1;

// A question nobody answered is an empty page.
export const encodeInk = (items) => {
  const texts = items.filter(isText);
  const strokes = items.filter((item) => !isText(item));
  if (!strokes.length) return '';
  return JSON.stringify({ v: 1, s: strokes.map(packStroke), ...(texts.length ? { q: texts.map(packText) } : {}) });
};

const unpackTexts = (q) =>
  (Array.isArray(q) ? q : [])
    .filter((text) => Array.isArray(text) && Number.isFinite(text[0]) && Array.isArray(text[1]) && text[1].every((line) => typeof line === 'string'))
    .map(([y, lines, rtl]) => ({ y, lines, rtl: rtl === 1 }));

export const decodeInk = (text) => {
  if (!text) return [];
  try {
    const { v, s, q } = JSON.parse(text);
    if (v !== 1) return [];
    const strokes = s
      .filter(([, , steps]) => Array.isArray(steps) && steps.length >= 3 && steps.length % 3 === 0 && steps.every(Number.isFinite))
      .map(([color, size, steps]) => ({
        color: Object.hasOwn(INK_COLORS, color) ? color : 'black',
        size: Number(size) || INK_SIZES.medium,
        points: unpackPoints(steps),
      }));
    return [...unpackTexts(q), ...strokes];
  } catch {
    return [];
  }
};

// The highest and lowest point of what is written.
export const inkRange = (strokes) => {
  let top = Infinity;
  let bottom = 0;
  for (const item of strokes) {
    if (isText(item)) {
      top = Math.min(top, item.y - 48);
      bottom = Math.max(bottom, item.y + (item.lines.length - 1) * LINE_HEIGHT + 12);
      continue;
    }
    const { points } = item;
    for (let i = 1; i < points.length; i += 3) {
      if (points[i] < top) top = points[i];
      if (points[i] > bottom) bottom = points[i];
    }
  }
  return { top: strokes.length ? top : 0, bottom };
};

const distanceToSegment = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const along = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
};

export const strokeTouches = ({ points, size }, x, y, radius) => {
  const reach = radius + size / 2;
  for (let i = 0; i < points.length; i += 3) {
    const from = Math.max(0, i - 3);
    if (distanceToSegment(x, y, points[from], points[from + 1], points[i], points[i + 1]) <= reach) return true;
  }
  return false;
};

// Adds a question under what is already on the page, unless it is there. `measure`
// gives the width of a text.
export const withQuestion = (items, question, measure) => {
  const words = question.trim().split(/\s+/);
  if (!words[0] || items.some((item) => isText(item) && item.lines.join(' ') === words.join(' '))) return items;
  const lines = [words[0]];
  for (const word of words.slice(1)) {
    const longer = `${lines[lines.length - 1]} ${word}`;
    if (measure(longer) <= TEXT_WIDTH) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  const y = items.length ? (Math.ceil(inkRange(items).bottom / LINE_HEIGHT) + 2) * LINE_HEIGHT : 2 * LINE_HEIGHT;
  return [...items, { lines, y, rtl: /[\u0600-\u06FF]/.test(question) }];
};

export const measureText = (text) => {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = TEXT_FONT;
  return ctx.measureText(text).width;
};

// A canvas doesn't wait for web fonts. Resolves to true when it is worth drawing
// again.
export const loadTextFont = async (items) => {
  const text = items.filter(isText).flatMap((item) => item.lines).join('');
  if (!text) return false;
  return document.fonts.load(TEXT_FONT, text).then(() => true, () => false);
};

const drawText = (ctx, { lines, y, rtl }, theme) => {
  ctx.fillStyle = TEXT_COLOR[theme];
  ctx.font = TEXT_FONT;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'start';
  lines.forEach((line, i) => ctx.fillText(line, rtl ? PAPER_WIDTH - TEXT_EDGE : TEXT_EDGE, y + i * LINE_HEIGHT - 15, TEXT_WIDTH));
};

export const drawItem = (ctx, item, theme) => {
  if (isText(item)) {
    drawText(ctx, item, theme);
    return;
  }
  drawStroke(ctx, item, INK_COLORS[item.color][theme]);
  drawStrokeEnd(ctx, item);
};

// Draws a stroke from its point number `from` on, so a line that is being
// written only gets its new part. Pressing harder makes it wider.
export const drawStroke = (ctx, { size, points }, color, from = 0) => {
  const count = points.length / 3;
  const x = (i) => points[i * 3];
  const y = (i) => points[i * 3 + 1];
  const width = (i) => size * (0.45 + 1.1 * points[i * 3 + 2]);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (count === 1) {
    ctx.beginPath();
    ctx.arc(x(0), y(0), width(0) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Curves run between the middles of the pieces, which rounds the corners.
  for (let i = Math.max(1, from); i < count; i += 1) {
    ctx.lineWidth = (width(i - 1) + width(i)) / 2;
    ctx.beginPath();
    if (i === 1) ctx.moveTo(x(0), y(0));
    else ctx.moveTo((x(i - 2) + x(i - 1)) / 2, (y(i - 2) + y(i - 1)) / 2);
    ctx.quadraticCurveTo(x(i - 1), y(i - 1), (x(i - 1) + x(i)) / 2, (y(i - 1) + y(i)) / 2);
    ctx.stroke();
  }
};

// The last half piece, once the pen is lifted.
export const drawStrokeEnd = (ctx, { points }) => {
  const n = points.length;
  if (n < 6) return;
  ctx.beginPath();
  ctx.moveTo((points[n - 6] + points[n - 3]) / 2, (points[n - 5] + points[n - 2]) / 2);
  ctx.lineTo(points[n - 3], points[n - 2]);
  ctx.stroke();
};
