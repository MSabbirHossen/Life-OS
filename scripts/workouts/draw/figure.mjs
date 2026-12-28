// Draws a faceless man in black lines on white, in the manner of the Everkinetic drawings.
// A pose says where the hips, hands and feet are; elbows and knees are worked out from that.
const INK = '#2b2b2b';
const rad = (d) => (d * Math.PI) / 180;
const n1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${n1(p[0])} ${n1(p[1])}`;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const side = (a) => [-a[1], a[0]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// ---- lines and shapes for the things around the man
export const line = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const shape = (d, w = 2.6, fill = '#fff') => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const circle = (x, y, r, w = 2.6, fill = '#fff') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
export const oval = (x, y, rx, ry, turn = 0, w = 2.6, fill = '#fff') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${n1(x)} ${n1(y)})" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
export const box = (x, y, w, h, r = 3, sw = 2.6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" stroke="${INK}" stroke-width="${sw}"/>`;
export const white = (d) => `<path d="${d}" fill="#fff"/>`;
/** A pole, tube or bar with two edges. */
export const bar = (a, b, w = 7) => {
  const d = `M${pt(a)}L${pt(b)}`;
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w - 4.4}" stroke-linecap="round"/>`;
};
export const ground = (y = 292, a = 20, b = 300) => line(`M${a} ${y}H${b}`, 2);
export const arrow = (a, b, curve = 0) => {
  const m = add(mix(a, b, 0.5), side(unit(sub(b, a))), curve);
  const u = unit(sub(b, curve ? m : a));
  const s = side(u);
  return line(`M${pt(a)}Q${pt(m)} ${pt(b)}M${pt(add(add(b, u, -9), s, 6))}L${pt(b)}L${pt(add(add(b, u, -9), s, -6))}`, 2.2);
};
export const turned = (deg, x, y, s) => `<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
export const placed = (x, y, k, s) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;

// ---- the body
// A limb between two joints. `l` and `r` are how far it bulges on each side.
const limb = (a, b, ra, l, r, rb, at = 0.4) => {
  const u = unit(sub(b, a));
  const s = side(u);
  const m = mix(a, b, at);
  const c = (k, sign) => add(m, s, sign * (2 * k - (ra + rb) / 2));
  return `M${pt(add(a, s, ra))}Q${pt(c(l, 1))} ${pt(add(b, s, rb))}A${rb} ${rb} 0 0 0 ${pt(add(b, s, -rb))}Q${pt(c(r, -1))} ${pt(add(a, s, -ra))}A${ra} ${ra} 0 0 0 ${pt(add(a, s, ra))}Z`;
};
// Shapes that belong together get one outline.
const merged = (parts, w = 2.6) =>
  parts.map((d) => `<path d="${d}" fill="#fff" stroke="${INK}" stroke-width="${w * 2}" stroke-linejoin="round"/>`).join('') +
  parts.map((d) => `<path d="${d}" fill="#fff"/>`).join('');

// The joint between two bones, on the asked side: b(ack), f(ront), u(p) or d(own).
const reach = (a, target, l1, l2, way) => {
  const v = sub(target, a);
  const d = Math.min(Math.max(len(v), Math.abs(l1 - l2) + 1), l1 + l2 - 0.5);
  const u = unit(v);
  const end = add(a, u, d);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const two = [1, -1].map((k) => add(add(a, u, along), side(u), k * out));
  const better = { b: (p) => p[0], f: (p) => -p[0], u: (p) => p[1], d: (p) => -p[1] }[way];
  return [two.sort((p, q) => better(p) - better(q))[0], end];
};

const ARM = [40, 38];
const LEG = [62, 60];

const arm = (s, spec, hold) => {
  const [x, y, way = 'b'] = spec;
  const [e, h] = reach(s, [x, y], ...ARM, way);
  const u = unit(sub(h, e));
  const hand = add(h, u, 5);
  const hint = side(unit(sub(e, s)));
  const d = mix(s, e, 0.5);
  return {
    hand,
    art: merged([limb(s, e, 12.5, 13, 13, 8.5, 0.45), limb(e, h, 8.5, 10, 9.5, 5.5, 0.3), limb(h, hand, 5.5, 8, 8, 6.5, 0.6)]) +
      line(`M${pt(add(d, hint, 7))}Q${pt(mix(s, e, 0.72))} ${pt(add(d, hint, -6))}`, 1.6) +
      line(`M${pt(add(mix(e, h, 0.2), hint, 2))}L${pt(mix(e, h, 0.55))}`, 1.4) + (hold ? hold(hand) : ''),
  };
};

const foot = (a, turn, dir) => {
  const u = [Math.cos(rad(turn)) * dir, Math.sin(rad(turn))];
  const s = [-u[1] * dir, u[0] * dir];
  const p = (x, y) => pt(add(add(a, u, x), s, y));
  return `M${p(-7, -4)}Q${p(-12, 6)} ${p(-9, 10)}L${p(23, 10)}Q${p(28, 8)} ${p(23, 4)}Q${p(12, 0)} ${p(7, -4)}Z`;
};

const leg = (h, spec, dir = 1) => {
  const [x, y, way = 'f', turn = 0] = spec;
  const [k, a] = reach(h, [x, y], ...LEG, way);
  const u = unit(sub(k, h));
  const s = side(u);
  const q = side(unit(sub(a, k)));
  // The calf is on the side the knee does not bend to.
  const bent = Math.sign((k[0] - h[0]) * (a[1] - k[1]) - (k[1] - h[1]) * (a[0] - k[0])) || dir;
  const hem = mix(h, k, 0.56);
  return {
    u,
    parts: [limb(h, k, 18, 17.5, 17.5, 11, 0.4), limb(k, a, 11, bent > 0 ? 14 : 10, bent > 0 ? 10 : 14, 6.5, 0.32), foot(a, turn, dir)],
    // The edge of the leg that lies against the belly when he folds up.
    fold: (sign) => line(`M${pt(add(mix(h, k, 0.1), s, sign * 15))}Q${pt(add(mix(h, k, 0.4), s, sign * 19))} ${pt(add(mix(h, k, 0.72), s, sign * 14.5))}`, 2),
    marks: line(`M${pt(add(hem, s, 16))}Q${pt(add(hem, u, 5))} ${pt(add(hem, s, -16))}`, 2.2) +
      line(`M${pt(add(mix(h, k, 0.72), s, 3))}L${pt(add(mix(h, k, 0.9), s, 5))}`, 1.4) +
      line(`M${pt(add(mix(k, a, 0.2), q, bent * 3))}Q${pt(add(mix(k, a, 0.4), q, bent * 7))} ${pt(add(mix(k, a, 0.6), q, bent * 3))}`, 1.5),
  };
};

const head = (p, deg, back) =>
  `<g transform="translate(${pt(p)}) rotate(${n1(deg)})">` +
  shape('M-15 -4C-15 -20 14 -21 15 -4C15.500 4 14 11 9 17C5 21 -3 21 -7 17C-13 12 -15 5 -15 -4Z') +
  (back ? '' : line('M-5 1C-9 -2 -10 5 -5 7', 1.5)) + '</g>';
const headFront = (p, deg) =>
  `<g transform="translate(${pt(p)}) rotate(${n1(deg)})">` +
  shape('M-14.500 -4C-14.500 -21 14.500 -21 14.500 -4C14.500 6 10 19 0 21C-10 19 -14.500 6 -14.500 -4Z') +
  line('M-15 0Q-18 4 -14 8M15 0Q18 4 14 8', 1.6) + '</g>';

/**
 * A man seen from the side, facing right.
 * h: hips. t: how far he leans forward, in degrees. b: how round the back is.
 * n: how far the head tips forward. near/far: arms as [x, y, elbow side]. leg/leg2: [x, y, knee side, foot angle].
 * hold/hold2: draws what the near or far hand holds, given its place. over: things in front of the body.
 */
const sideView = ({ h, t = 0, b = 0, n = 0, near, far, leg: l1, leg2: l2, hold, hold2, over = '' }) => {
  const up = [Math.sin(rad(t)), -Math.cos(rad(t))];
  const front = [-up[1], up[0]];
  const s = add(h, up, 72);
  const m = add(add(h, up, 34), front, -b);
  const lineUp = unit(sub(s, m));
  const face = Math.atan2(lineUp[0], -lineUp[1]) * (180 / Math.PI) + n;
  const hu = [Math.sin(rad(face)), -Math.cos(rad(face))];
  const neck = add(s, lineUp, 6);
  const hp = add(add(neck, hu, 27), [-hu[1], hu[0]], 4);
  const f2 = [-lineUp[1], lineUp[0]];
  // Belly and back run through the bend in the middle.
  const p = (o, x, y, v = up, w = front) => pt(add(add(o, v, y), w, x));
  const torso = `M${p(h, 15, -10)}Q${p(m, 18, -6)} ${p(m, 15, 4)}Q${p(m, 22, 14)} ${p(s, 20, -14, lineUp, f2)}Q${p(s, 22, 2, lineUp, f2)} ${p(s, 6, 11, lineUp, f2)}L${p(s, -9, 11, lineUp, f2)}Q${p(s, -22, 0, lineUp, f2)} ${p(s, -20, -14, lineUp, f2)}Q${p(m, -18, 14)} ${p(m, -14, 2)}Q${p(m, -14, -12)} ${p(h, -20, 0)}Q${p(h, -20, -14)} ${p(h, 0, -18)}Z`;
  const armFar = far && arm(add(s, f2, 3), far, hold2);
  const armNear = near && arm(add(s, f2, -1), near, hold);
  const back = l2 && leg(h, l2);
  const front2 = l1 && leg(h, l1);
  // How far the near thigh is folded towards the chest.
  const folded = front2 && front2.u[0] * up[0] + front2.u[1] * up[1] > -0.35;
  const belly = front2 && Math.sign(side(front2.u)[0] * up[0] + side(front2.u)[1] * up[1]);
  return (armFar?.art ?? '') + (back ? merged(back.parts) + back.marks : '') +
    merged([torso, limb(add(s, lineUp, -2), hp, 10, 9, 9, 8), ...(front2?.parts ?? [])]) + head(hp, face) +
    line(`M${p(h, 16, 9)}Q${p(h, 0, 5)} ${p(h, -17, 11)}M${p(h, 16, 4)}Q${p(h, 0, 0)} ${p(h, -18, 6)}`, 1.9) +
    line(`M${p(m, 8, 12)}L${p(m, 10, 2)}M${p(m, 3, 9)}L${p(m, 1, 1)}M${p(s, 15, -18, lineUp, f2)}Q${p(s, 9, -24, lineUp, f2)} ${p(s, 2, -21, lineUp, f2)}`, 1.5) +
    (front2 ? front2.marks + (folded ? front2.fold(belly) : '') : '') + over + (armNear?.art ?? '');
};

/** A man seen from the front (or the back). arms and legs: [his left on the page, right on the page]. */
const frontView = ({ h, t = 0, n = 0, arms = [], legs = [], back = false, squat = 0, hold = [], over = '' }) => {
  const up = [Math.sin(rad(t)), -Math.cos(rad(t))];
  const right = [-up[1], up[0]];
  const p = (x, y) => add(add(h, up, y), right, x);
  const q = (x, y) => pt(p(x, y));
  const s = [p(-31, 66 - squat), p(31, 66 - squat)];
  const j = [p(-13, 0), p(13, 0)];
  const top = 66 - squat;
  const torso = `M${q(-27, -10)}Q${q(-25, 14)} ${q(-22, 24)}Q${q(-32, 40)} ${q(-36, top)}Q${q(-30, top + 13)} ${q(-9, top + 14)}L${q(9, top + 14)}Q${q(30, top + 13)} ${q(36, top)}Q${q(32, 40)} ${q(22, 24)}Q${q(25, 14)} ${q(27, -10)}Q${q(0, -22)} ${q(-27, -10)}Z`;
  const hp = add(p(0, top + 37), [Math.sin(rad(t + n)) * 6 - up[0] * 6, 0]);
  const both = [-1, 1].flatMap((d, i) => (legs[i] ? [leg(j[i], legs[i], legs[i][4] ?? d)] : []));
  return merged([torso, limb(p(0, top + 4), hp, 11, 10, 10, 9), ...both.flatMap((l) => l.parts)]) + headFront(hp, t + n) +
    both.map((l) => l.marks).join('') +
    line(`M${q(-24, 9)}Q${q(0, 4)} ${q(24, 9)}M${q(-25, 4)}Q${q(0, -1)} ${q(25, 4)}M${q(0, -1)}L${q(0, -17)}M${q(-22, -8)}L${q(-10, -13)}M${q(22, -8)}L${q(10, -13)}`, 1.9) +
    (back
      ? line(`M${q(0, 14)}L${q(0, top - 4)}M${q(-24, top - 6)}Q${q(-12, top - 12)} ${q(-8, top - 24)}M${q(24, top - 6)}Q${q(12, top - 12)} ${q(8, top - 24)}`, 1.6)
      : line(`M${q(-26, top - 14)}Q${q(-12, top - 24)} ${q(0, top - 16)}Q${q(12, top - 24)} ${q(26, top - 14)}M${q(0, top - 14)}L${q(0, 12)}M${q(-10, 34)}L${q(-3, 33)}M${q(10, 34)}L${q(3, 33)}M${q(-10, 23)}L${q(-3, 22)}M${q(10, 23)}L${q(3, 22)}M${q(-14, top + 8)}Q${q(-6, top + 6)} ${q(-3, top + 2)}M${q(14, top + 8)}Q${q(6, top + 6)} ${q(3, top + 2)}`, 1.5)) +
    over + arms.map((a, i) => (a ? arm(s[i], a, hold[i]).art : '')).join('');
};

export const man = (pose) => {
  return pose.arms || pose.legs ? frontView(pose) : sideView(pose);
};

export const picture = (parts) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><rect width="320" height="320" fill="#fff"/>${parts.join('')}</svg>\n`;
