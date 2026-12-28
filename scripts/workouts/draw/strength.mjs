import { arrow, bar, box, circle, ground, line, man, turned } from './figure.mjs';

export const plate = (x, y, r = 30) => circle(x, y, r) + circle(x, y, r - 6, 1.6) + circle(x, y, 5, 2);
const plateAt = (r) => ([x, y]) => plate(Math.round(x), Math.round(y), r);
export const dumbbell = (turn = 0) => ([x, y]) =>
  turned(turn, x, y, bar([x - 12, y], [x + 12, y], 6) + box(x - 21, y - 10, 9, 20, 3, 2.2) + box(x + 12, y - 10, 9, 20, 3, 2.2));
export const kettlebell = (turn = 0) => ([x, y]) =>
  turned(turn, x, y, line(`M${x - 8} ${y + 14}L${x - 9} ${y}Q${x} ${y - 7} ${x + 9} ${y}L${x + 8} ${y + 14}`, 5) + circle(x, y + 22, 14));
export const mat = (a = 20, b = 300, y = 286) => box(a, y, b - a, 7, 3, 2);
const barbell = (y, r = 26, a = 34, b = 286) =>
  bar([a - 18, y], [b + 18, y], 6) + [a, b].map((x) => box(x - 5, y - r, 10, 2 * r, 4)).join('') + [a + 12, b - 12].map((x) => box(x - 4, y - r * 0.7, 8, r * 1.4, 3, 2.2)).join('');
const tower = (x, top = 40) => box(x, top, 26, 290 - top, 3) + [0, 1, 2, 3, 4, 5].map((i) => line(`M${x + 5} ${214 + i * 12}h16`, 2)).join('');

const plank = { h: [148, 226], t: 72, n: -4, near: [214, 278, 'b'], far: [220, 278, 'b'], leg: [34, 268, 'd', 70], leg2: [38, 268, 'd', 70] };
const lying = { h: [168, 268], t: -90, n: 6 };

export const STRENGTH = {
  'ab-wheel-rollout': [mat(), man({ h: [128, 220], t: 72, b: 4, n: 6, near: [262, 262, 'u'], far: [262, 262, 'u'], leg: [58, 272, 'd', 150], leg2: [62, 272, 'd', 150] }), circle(266, 268, 17), circle(266, 268, 5, 2), arrow([240, 306], [292, 306])],
  'assisted-pull-ups': [bar([60, 46], [260, 46], 8), man({ h: [160, 168], back: true, arms: [[106, 40, 'b'], [214, 40, 'f']], legs: [[152, 254, 'b', 60], [168, 254, 'f', 60]] }), line('M160 52C186 120 190 220 176 262Q160 282 144 262C130 220 134 120 160 52', 4)],
  'barbell-thruster': [ground(), man({ h: [160, 208], squat: 8, arms: [[112, 60, 'b'], [208, 60, 'f']], legs: [[106, 280, 'b', 10], [214, 280, 'f', 10]] }), barbell(54)],
  'battle-ropes': [ground(), man({ h: [104, 202], t: 26, near: [176, 158, 'd'], far: [182, 198, 'd'], leg: [116, 280, 'f'], leg2: [86, 280, 'f'] }), line('M180 158C204 100 214 236 240 200S268 236 304 276', 5), line('M188 200C208 250 226 160 250 214S284 270 304 284', 5)],
  'bird-dog': [mat(), man({ h: [134, 214], t: 86, n: -12, near: [202, 276, 'b'], far: [282, 192, 'd'], leg: [80, 272, 'd', 160], leg2: [26, 206, 'd', 80] })],
  'bodyweight-lunges': [ground(), man({ h: [146, 206], near: [168, 196, 'b'], far: [172, 196, 'b'], leg: [202, 280, 'f'], leg2: [76, 272, 'd', 60] })],
  'bodyweight-squat': [ground(), man({ h: [124, 218], t: 32, n: -20, near: [232, 160, 'd'], far: [236, 156, 'd'], leg: [148, 280, 'f'], leg2: [156, 280, 'f'] })],
  'box-jumps': [ground(), box(176, 214, 120, 76, 2), man({ h: [146, 128], t: 34, n: -14, near: [216, 78, 'd'], far: [222, 74, 'd'], leg: [180, 186, 'f', 10], leg2: [192, 190, 'f', 10] }), arrow([72, 280], [104, 178], -26)],
  'bodyweight-calf-raises': [ground(), man({ h: [152, 150], near: [150, 146, 'b'], far: [160, 146, 'b'], leg: [152, 268, 'f', 48], leg2: [160, 268, 'f', 48] }), arrow([222, 268], [222, 214])],
  'bulgarian-split-squat': [ground(), box(20, 226, 74, 10), line('M32 236V290M82 236V290', 4), man({ h: [152, 202], t: 10, near: [160, 210, 'b'], far: [176, 210, 'b'], hold: dumbbell(), hold2: dumbbell(), leg: [196, 280, 'f'], leg2: [70, 216, 'd', 165] })],
  'cable-crunch': [mat(20, 250), tower(276, 22), man({ h: [106, 218], t: 62, b: 14, n: 40, near: [196, 188, 'd'], far: [200, 186, 'd'], leg: [44, 274, 'd', 160], leg2: [50, 274, 'd', 160] }), line('M204 186L280 40', 2.4), arrow([246, 170], [226, 226], -8)],
  'cable-lateral-raise': [ground(), tower(20), line('M40 280L262 118', 2.4), man({ h: [160, 164], arms: [[126, 176, 'b'], [258, 110, 'u']], legs: [[140, 280, 'b'], [180, 280, 'f']] }), arrow([284, 146], [284, 96])],
  'cable-woodchoppers': [ground(), tower(276, 22), line('M224 104L282 40', 2.4), man({ h: [132, 172], t: 8, near: [220, 106, 'd'], far: [224, 102, 'd'], leg: [112, 280, 'f'], leg2: [172, 280, 'f'] }), arrow([244, 130], [204, 232], -26)],
  'clean-and-jerk': [ground(), man({ h: [152, 176], near: [150, 42, 'b'], far: [156, 42, 'b'], leg: [206, 280, 'f'], leg2: [82, 274, 'd', 55] }), plate(156, 38, 32)],
  'dead-bug': [mat(), man({ ...lying, near: [22, 256, 'u'], far: [102, 190, 'b'], leg: [286, 252, 'u', -80], leg2: [218, 214, 'u', -80] })],
  'face-pulls': [ground(), tower(276, 60), line('M176 88L280 86', 2.4), man({ h: [124, 172], t: -6, near: [164, 88, 'u'], far: [168, 86, 'u'], leg: [104, 280, 'f'], leg2: [152, 280, 'f'] }), arrow([250, 116], [214, 118])],
  'farmer-s-walk': [ground(), man({ h: [148, 172], t: 4, near: [150, 178, 'b'], far: [160, 178, 'b'], hold: kettlebell(), hold2: kettlebell(), leg: [190, 278, 'f', -12], leg2: [100, 268, 'd', 50] })],
  'flutter-kicks': [mat(), man({ ...lying, n: 24, near: [150, 276, 'd'], far: [150, 276, 'd'], leg: [284, 226, 'u', -60], leg2: [288, 258, 'u', -60] }), arrow([286, 200], [286, 160])],
  'goblet-squat': [ground(), man({ h: [160, 222], squat: 8, arms: [[150, 184, 'd'], [170, 184, 'd']], legs: [[106, 280, 'b', 10], [214, 280, 'f', 10]] }), kettlebell()([160, 160])],
  'hanging-knee-raises': [bar([60, 34], [260, 34], 8), man({ h: [140, 188], t: 6, near: [150, 34, 'b'], far: [156, 34, 'b'], leg: [174, 238, 'f', 20], leg2: [184, 236, 'f', 20] }), arrow([234, 240], [234, 184])],
  'hanging-leg-raises': [bar([50, 34], [250, 34], 8), man({ h: [128, 188], t: 8, near: [142, 34, 'b'], far: [148, 34, 'b'], leg: [246, 172, 'd', -76], leg2: [248, 166, 'd', -76] }), arrow([270, 262], [286, 206], 8)],
  'hip-thrust-barbell': [ground(), box(24, 206, 74, 14), line('M38 220V290M84 220V290', 4), man({ h: [168, 204], t: -86, n: 24, near: [166, 194, 'u'], far: [170, 194, 'u'], leg: [228, 280, 'u'], leg2: [234, 280, 'u'] }), plate(172, 182, 32)],
  'incline-push-ups': [ground(), box(212, 212, 88, 12), line('M226 224V290M286 224V290', 4), man({ h: [138, 196], t: 56, near: [228, 204, 'b'], far: [234, 204, 'b'], leg: [44, 266, 'd', 60], leg2: [50, 268, 'd', 60] })],
  'jump-squat': [ground(), man({ h: [152, 146], t: 12, near: [112, 180, 'b'], far: [126, 178, 'b'], leg: [140, 256, 'f', 48], leg2: [158, 252, 'f', 48] }), arrow([228, 230], [228, 150])],
  'kettlebell-clean-and-press': [ground(), man({ h: [160, 164], arms: [[126, 178, 'b'], [204, 34, 'f']], legs: [[134, 280, 'b'], [186, 280, 'f']] }), kettlebell()([208, 26])],
  'kettlebell-swing': [ground(), man({ h: [124, 180], t: 6, near: [218, 126, 'd'], far: [222, 124, 'd'], leg: [110, 280, 'f'], leg2: [142, 280, 'f'] }), kettlebell(-82)([224, 122]), arrow([198, 250], [258, 168], 22)],
  'knee-push-ups': [mat(), man({ h: [146, 234], t: 66, near: [216, 278, 'b'], far: [222, 278, 'b'], leg: [58, 226, 'd', 175], leg2: [64, 232, 'd', 175] })],
  'machine-row': [ground(), tower(284, 60), line('M196 156L288 156', 2.4), box(206, 120, 14, 84, 6), line('M213 204V290', 5), box(82, 234, 62, 12, 5), line('M112 246V290', 6), man({ h: [112, 216], near: [178, 158, 'b'], far: [184, 156, 'b'], leg: [184, 280, 'u'], leg2: [190, 280, 'u'] }), arrow([176, 128], [136, 128])],
  'medicine-ball-slam': [ground(), man({ h: [148, 172], t: -4, near: [172, 42, 'b'], far: [178, 42, 'b'], leg: [136, 280, 'f'], leg2: [172, 280, 'f'] }), circle(180, 26, 21), line('M160 22Q180 34 200 22', 1.8), arrow([236, 70], [236, 200])],
  'mountain-climbers': [mat(), man({ ...plank, leg: [158, 268, 'f', 50], leg2: [34, 268, 'd', 70] })],
  'muscle-ups': [bar([50, 196], [270, 196], 8), line('M62 198V296M258 198V296', 4), man({ h: [160, 180], arms: [[116, 186, 'b'], [204, 186, 'f']], legs: [[150, 284, 'b', 60], [170, 284, 'f', 60]] }), arrow([286, 180], [286, 90])],
  'nordic-hamstring-curl': [mat(), box(26, 252, 26, 34, 8), man({ h: [138, 222], t: 34, near: [214, 196, 'd'], far: [220, 192, 'd'], leg: [44, 274, 'd', 160], leg2: [50, 274, 'd', 160] }), arrow([240, 150], [276, 206], -10)],
  'pike-push-ups': [mat(), man({ h: [150, 154], t: 138, n: 6, near: [222, 280, 'b'], far: [230, 280, 'b'], leg: [82, 268, 'f', 50], leg2: [90, 270, 'f', 50] })],
  'pistol-squat': [ground(), man({ h: [118, 232], t: 30, n: -18, near: [226, 172, 'd'], far: [230, 170, 'd'], leg: [148, 280, 'f'], leg2: [240, 238, 'u', -70] })],
  'plank-timed': [mat(), man({ h: [146, 236], t: 82, n: -8, near: [248, 278, 'd'], far: [254, 276, 'd'], leg: [28, 266, 'd', 75], leg2: [32, 266, 'd', 75] })],
  'push-press': [ground(), man({ h: [160, 172], arms: [[112, 44, 'b'], [208, 44, 'f']], legs: [[134, 280, 'b'], [186, 280, 'f']] }), barbell(38)],
  'resistance-band-row': [mat(), line('M150 226L262 270M156 222L266 262', 3), man({ h: [96, 262], t: -4, near: [140, 226, 'b'], far: [148, 222, 'b'], leg: [212, 270, 'u', -80], leg2: [216, 268, 'u', -80] })],
  'reverse-pec-deck': [ground(), box(146, 236, 28, 54, 3), man({ h: [160, 216], back: true, arms: [[56, 134, 'd'], [264, 134, 'd']], legs: [[112, 280, 'b'], [208, 280, 'f']] }), line('M50 158V60H270V158', 5), box(126, 220, 68, 14, 6), arrow([82, 180], [56, 162], 0), arrow([238, 180], [264, 162], 0)],
  'russian-twist': [mat(), man({ h: [128, 262], t: -28, n: 14, near: [152, 222, 'd'], far: [158, 220, 'd'], leg: [224, 246, 'u', -30], leg2: [230, 250, 'u', -30] }), circle(160, 222, 16), arrow([112, 150], [202, 166], -26)],
  'side-lying-leg-raise': [mat(), man({ h: [168, 262], t: -84, n: -4, far: [30, 276, 'u'], near: [116, 276, 'u'], leg: [280, 204, 'd', 50], leg2: [290, 268, 'u', 50] }), arrow([304, 250], [304, 200])],
  'single-leg-dumbbell-deadlift': [ground(), man({ h: [138, 170], t: 84, n: -8, near: [206, 238, 'b'], hold: dumbbell(), leg: [142, 280, 'f'], leg2: [20, 164, 'd', 92] })],
  'single-leg-glute-bridge': [mat(), man({ h: [150, 236], t: -108, n: 14, near: [124, 278, 'u'], far: [124, 278, 'u'], leg: [204, 276, 'u'], leg2: [254, 172, 'u', -40] })],
  'sit-ups': [mat(), man({ h: [128, 262], t: 14, b: 10, n: 8, near: [144, 170, 'f'], far: [150, 170, 'f'], leg: [214, 276, 'u'], leg2: [222, 276, 'u'] }), arrow([48, 232], [84, 158], -20)],
  'sumo-deadlift': [ground(), man({ h: [160, 204], squat: 6, arms: [[146, 216, 'b'], [174, 216, 'f']], legs: [[82, 280, 'b'], [238, 280, 'f']] }), barbell(222, 32, 44, 276)],
  'trap-bar-deadlift': [ground(), man({ h: [138, 200], t: 28, n: -14, near: [164, 214, 'b'], leg: [148, 280, 'f'], leg2: [156, 280, 'f'] }), bar([96, 226], [234, 226], 6), plate(166, 250, 38).replaceAll('fill="#fff"', 'fill="none"')],
  'turkish-get-up': [mat(), man({ h: [152, 252], t: -30, n: 0, near: [58, 276, 'u'], far: [118, 88, 'b'], hold2: kettlebell(180), leg: [216, 276, 'u'], leg2: [272, 274, 'u', -70] })],
  'v-ups': [mat(), man({ h: [146, 264], t: -46, n: 10, near: [178, 196, 'd'], far: [184, 192, 'd'], leg: [244, 186, 'u', -50], leg2: [248, 190, 'u', -50] })],
  'wall-push-ups': [ground(), box(270, 30, 26, 260, 0), man({ h: [138, 182], t: 26, near: [258, 122, 'd'], far: [260, 118, 'd'], leg: [82, 278, 'f', 14], leg2: [90, 278, 'f', 14] })],
  'wall-sit': [ground(), box(52, 30, 26, 260, 0), man({ h: [102, 216], near: [148, 196, 'b'], far: [154, 196, 'b'], leg: [166, 280, 'u'], leg2: [172, 280, 'u'] })],
  'wide-push-ups': [mat(), man({ h: [160, 242], squat: 44, arms: [[72, 272, 'b'], [248, 272, 'f']], legs: [] }), arrow([84, 304], [48, 304]), arrow([236, 304], [272, 304])],
  'wrist-curl': [ground(), box(62, 232, 92, 12, 4), line('M76 244V290M140 244V290', 4), man({ h: [112, 212], t: 20, near: [204, 198, 'd'], far: [208, 196, 'd'], leg: [172, 280, 'u'], leg2: [178, 280, 'u'] }), plate(214, 198, 20), arrow([246, 214], [242, 166], 12)],
};
