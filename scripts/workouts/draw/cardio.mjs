import { arrow, bar, box, circle, ground, line, man, oval, placed, shape, turned, white } from './figure.mjs';
import { kettlebell, mat } from './strength.mjs';

export const water = (y) => {
  const wave = (at, x = 0) => `M${x} ${at}${'q13 -9 26 0t26 0'.repeat(1)}${'t26 0'.repeat(11)}`;
  return white(`${wave(y)}V320H0Z`) + line(wave(y), 2.4) + line(`M30 ${y + 26}q12 -8 24 0t24 0M200 ${y + 30}q12 -8 24 0t24 0M110 ${y + 52}q12 -8 24 0t24 0`, 1.8);
};
export const walk = { h: [152, 163], t: 3, near: [116, 176, 'b'], far: [198, 158, 'b'], leg: [192, 276, 'f', -14], leg2: [106, 268, 'd', 48] };
export const run = { h: [150, 160], t: 14, n: -10, near: [118, 148, 'b'], far: [218, 118, 'd'], leg: [70, 222, 'd', 100], leg2: [204, 240, 'f', 0] };
const slope = (y1, y2) => line(`M10 ${y1}L310 ${y2}`, 2.2);
const pines = shape('M262 130l-18 34h10l-14 28h44l-14 -28h10ZM262 192v14', 2) + shape('M40 150l-14 28h8l-11 22h34l-11 -22h8ZM40 200v12', 2);
const speed = (y) => line(`M16 ${y}h34M24 ${y + 24}h22M12 ${y + 48}h30`, 2);
const stairs = line('M10 292H70V256H130V220H190V184H250V148H310', 2.6);
const treadmill = (tilt = 0) => turned(-tilt, 60, 292, box(34, 284, 236, 12, 5)) + bar([262, 286 - tilt * 3.4], [244, 146 - tilt * 2], 9) + bar([246, 148 - tilt * 2], [212, 152 - tilt * 2], 8);
const wheel = (x, y, r = 44) => circle(x, y, r) + circle(x, y, r - 5, 1.4) + [0, 45, 90, 135].map((a) => turned(a, x, y, line(`M${x - r + 5} ${y}H${x + r - 5}`, 1))).join('') + circle(x, y, 4, 2);
const bike = (drop) => wheel(78, 246) + wheel(248, 246) + line('M78 246L122 176L156 248ZM122 176L222 168L156 248M116 156L124 180M216 146L248 246', 4) + line('M102 154H132', 7) + line(drop ? 'M214 148H234Q244 158 228 168' : 'M216 146L204 136', 5) + circle(156, 248, 11);
const cyclist = (t, hands, k = {}) => ({ h: [120, 142], t, near: hands, far: [hands[0] + 4, hands[1] - 2, hands[2]], leg: [166, 256, 'f', 8], leg2: [150, 224, 'f', 8], ...k });
const gymBike = line('M44 292H112M196 292H262M78 290L124 240L226 290M116 170L128 244M218 150L208 280', 5) + circle(204, 248, 36) + circle(204, 248, 12, 2) + line('M98 164H132', 8) + line('M220 150L196 144', 5) + circle(146, 250, 11);
const rower = (hands) => bar([30, 274], [250, 274], 8) + line('M44 276V292M240 276V292', 4) + circle(268, 240, 34) + circle(268, 240, 10, 2) + line(`M${hands[0]} ${hands[1]}L262 214`, 2);
const elliptical = circle(66, 246, 36) + circle(66, 246, 10, 2) + line('M30 292H280M240 290L232 120', 5) + box(218, 92, 30, 24, 4) + bar([84, 262], [214, 284], 8) + bar([70, 224], [204, 258], 8);
const ball = (x, y, r = 14) => circle(x, y, r);

const jog = (extra = {}) => man({ ...run, t: 6, leg: [96, 240, 'd', 80], leg2: [186, 262, 'f', 0], ...extra });
const jack = man({ h: [160, 156], arms: [[84, 40, 'u'], [236, 40, 'u']], legs: [[92, 258, 'b', 30], [228, 258, 'f', 30]] });
const rope = (low) => [ground(), man({ h: [160, 158], arms: [[96, 168, 'b'], [224, 168, 'f']], legs: [[146, low ? 274 : 266, 'b', 40], [174, low ? 274 : 266, 'f', 40]] }), line(`M92 172C20 60 90 16 160 16S300 60 228 172`, 2.6)];
const rowing = (t, hands) => [rower(hands), man({ h: [112, 250], t, near: [...hands, 'b'], far: [hands[0] + 4, hands[1], 'b'], leg: [214, 258, 'u', -40], leg2: [218, 256, 'u', -40] }), line(`M${hands[0] + 6} ${hands[1] - 10}v20`, 5), box(92, 264, 40, 8, 4)];
const crawl = [man({ h: [150, 196], t: 84, n: -4, near: [280, 150, 'u'], far: [250, 232, 'd'], leg: [36, 200, 'd', 80], leg2: [40, 212, 'd', 80] }), water(204)];

export const CARDIO = {
  walking: [ground(), man(walk)],
  'slow-walking': [ground(), man({ ...walk, t: 0, near: [134, 182, 'b'], far: [174, 180, 'b'], leg: [176, 280, 'f', -6], leg2: [126, 276, 'd', 26] })],
  'brisk-walking': [ground(), man({ ...walk, t: 6, near: [110, 160, 'b'], far: [208, 130, 'd'], leg: [200, 274, 'f', -18], leg2: [98, 264, 'd', 52] })],
  'very-brisk-walking': [ground(), speed(120), man({ ...walk, t: 8, near: [106, 156, 'b'], far: [212, 122, 'd'], leg: [206, 272, 'f', -20], leg2: [92, 262, 'd', 56] })],
  'walking-the-dog': [ground(), placed(-34, 0, 1, man({ ...walk, far: [196, 150, 'b'] })), line('M166 150Q206 176 236 226', 2), shape('M214 236Q206 224 200 212Q212 218 222 226H254L262 206L272 214L288 218Q290 228 276 230L268 246V288H260V256H232L226 288H218Z')],
  'treadmill-walking': [treadmill(), man({ ...walk, h: [142, 156], leg: [180, 268, 'f', -10], leg2: [98, 260, 'd', 44], near: [110, 168, 'b'], far: [194, 150, 'b'] })],
  'incline-treadmill-walking': [treadmill(8), man({ ...walk, h: [138, 144], t: 12, leg: [182, 250, 'f', -10], leg2: [92, 258, 'd', 36], near: [106, 156, 'b'], far: [196, 134, 'b'] })],
  'treadmill-jogging-5-mph-8-km-h': [treadmill(), jog({ h: [138, 150], leg: [82, 226, 'd', 80], leg2: [172, 252, 'f', 0], near: [106, 138, 'b'], far: [202, 110, 'd'] })],
  'nordic-walking': [ground(), man({ ...walk, near: [112, 162, 'b'], far: [212, 130, 'd'] }), line('M108 164L56 290M218 132L190 290', 3)],
  hiking: [pines, slope(296, 270), shape('M96 84Q82 86 82 112V148Q84 160 104 158H128V88Z'), man({ ...walk, h: [152, 160], t: 8, far: [214, 130, 'd'], leg: [196, 264, 'f', -10], leg2: [106, 270, 'd', 40] }), line('M220 132L232 276', 3)],
  backpacking: [slope(294, 282), shape('M124 44H84Q70 46 70 66V148Q72 162 92 162H130ZM72 92H124M84 58h26', 2.6), oval(98, 34, 26, 10), man({ ...walk, t: 10, near: [170, 122, 'b'], far: [178, 120, 'b'] })],
  'climbing-stairs': [stairs, man({ h: [136, 122], t: 8, near: [110, 138, 'b'], far: [186, 110, 'b'], leg: [164, 208, 'f'], leg2: [96, 238, 'f', 24] })],
  'climbing-stairs-fast': [placed(19, 34, 0.88, [stairs, speed(90), man({ h: [142, 112], t: 18, near: [108, 112, 'b'], far: [212, 76, 'd'], leg: [216, 172, 'f'], leg2: [92, 226, 'f', 40] })].join(''))],
  jogging: [ground(), jog()],
  'jogging-in-place': [ground(), man({ h: [152, 162], t: 2, near: [128, 140, 'b'], far: [202, 112, 'd'], leg: [150, 280, 'f'], leg2: [170, 216, 'f', 20] }), arrow([238, 230], [238, 176])],
  'outdoor-running-6-mph-10-km-h': [ground(), line('M20 292q20 -24 44 -10t40 10M230 292q22 -20 44 -4t30 4', 1.8), man(run)],
  'running-7-mph-11-km-h': [ground(), man(run), line('M14 150h30M8 176h26', 2)],
  'running-8-mph-13-km-h': [ground(), speed(118), man({ ...run, t: 18 })],
  'running-10-mph-16-km-h': [ground(), speed(100), line('M10 178h36', 2), man({ ...run, t: 26, n: -20, near: [104, 138, 'b'], far: [234, 104, 'd'], leg: [52, 210, 'd', 100], leg2: [216, 216, 'f', 10] })],
  'trail-running': [pines, line('M10 288q30 -14 56 2t60 -6t70 6t60 -8t54 2', 2.2), man(run)],
  'uphill-running': [slope(300, 208), man({ ...run, h: [146, 146], t: 24, n: -18, near: [108, 128, 'b'], far: [224, 98, 'd'], leg: [66, 224, 'd', 70], leg2: [204, 212, 'f', -16] })],
  'running-up-stairs': [placed(19, 34, 0.88, [stairs, speed(76), man({ h: [146, 108], t: 22, n: -14, near: [106, 104, 'b'], far: [222, 68, 'd'], leg: [84, 194, 'd', 60], leg2: [218, 172, 'f'] })].join(''))],
  'shuttle-runs': [ground(), shape('M24 290l12 -34l12 34ZM272 290l12 -34l12 34Z'), man({ ...run, t: 24, n: -16 }), arrow([140, 308], [60, 308]), arrow([180, 308], [260, 308])],
  'leisure-cycling': [ground(), bike(), man(cyclist(12, [204, 134, 'b']))],
  'cycling-moderate': [ground(), bike(), man(cyclist(26, [206, 136, 'd']))],
  'cycling-to-work': [ground(), bike(), shape('M80 72Q68 74 68 92V122Q70 132 84 130H112V74Z'), man(cyclist(14, [204, 134, 'b']))],
  'cycling-fast': [ground(), speed(96), bike(true), man(cyclist(56, [232, 158, 'd'], { n: -34 }))],
  'stationary-cycling-moderate': [gymBike, man(cyclist(16, [198, 142, 'b'], { h: [116, 150] }))],
  'stationary-cycling-vigorous': [gymBike, man(cyclist(38, [206, 144, 'd'], { h: [112, 136], n: -20, leg: [158, 246, 'f', 14] })), speed(90)],
  'arm-bike': [ground(), line('M236 290V170M206 290H266', 6), circle(236, 158, 32), circle(236, 158, 8, 2), box(56, 234, 64, 12, 5), line('M88 246V290M60 236V150', 6), man({ h: [92, 216], t: 6, near: [182, 150, 'd'], far: [194, 176, 'd'], leg: [160, 280, 'u'], leg2: [168, 280, 'u'] }), line('M236 158L190 148', 5)],
  'jump-rope-skipping': rope(false),
  'jump-rope-slow': rope(true),
  'rowing-machine-moderate': rowing(-2, [172, 210]),
  'rowing-machine-vigorous': rowing(-22, [128, 204]),
  'rowing-machine-vigorous-hiit': [...rowing(-22, [128, 204]), line('M30 100h34M22 126h26', 2)],
  'elliptical-trainer': [elliptical, man({ h: [142, 148], near: [206, 118, 'b'], far: [180, 106, 'b'], leg: [186, 266, 'f', 10], leg2: [104, 246, 'f', 14] }), line('M210 124L216 286M186 108L180 262', 4)],
  'elliptical-trainer-vigorous': [elliptical, speed(90), man({ h: [138, 144], t: 14, n: -8, near: [214, 112, 'd'], far: [172, 116, 'b'], leg: [190, 262, 'f', 10], leg2: [96, 240, 'f', 16] }), line('M218 116L218 286M178 120L172 262', 4)],
  'stairmaster-stepmill': [placed(27, 50, 0.84, [shape('M60 292V262H108V232H156V202H204V172H252V292Z'), line('M252 176L238 92', 6), box(218, 70, 36, 24, 4), line('M236 110L176 120', 5), man({ h: [146, 94], t: 8, near: [202, 112, 'b'], far: [208, 108, 'b'], leg: [180, 190, 'f'], leg2: [120, 210, 'f', 20] })].join(''))],
  'ski-machine': [ground(), box(272, 24, 26, 266, 4), line('M272 40H246', 5), line('M248 42L196 178', 2), man({ h: [128, 178], t: 42, n: -20, near: [186, 186, 'd'], far: [192, 180, 'd'], leg: [140, 280, 'f'], leg2: [150, 280, 'f'] }), arrow([232, 160], [204, 226], -10)],
  burpees: [mat(), man({ h: [138, 212], t: 74, n: -6, near: [212, 276, 'b'], far: [218, 276, 'b'], leg: [26, 264, 'd', 70], leg2: [30, 266, 'd', 70] }), arrow([266, 236], [266, 150])],
  'hiit-circuit-burpees-mountain-climbers': [mat(), man({ h: [138, 212], t: 74, n: -6, near: [212, 276, 'b'], far: [218, 276, 'b'], leg: [146, 266, 'f', 50], leg2: [26, 264, 'd', 70] }), circle(276, 66, 28), line('M276 66V48M276 66L288 72M270 34h12', 2.6)],
  'hiit-moderate': [ground(), man({ h: [152, 162], t: 4, near: [128, 140, 'b'], far: [202, 108, 'd'], leg: [150, 280, 'f'], leg2: [178, 210, 'f', 16] }), circle(270, 66, 28), line('M270 66V48M270 66L282 72M264 34h12', 2.6)],
  'jumping-jacks': [ground(), jack],
  'circuit-training': [ground(), man({ h: [124, 180], t: 6, near: [218, 126, 'd'], far: [222, 124, 'd'], leg: [110, 280, 'f'], leg2: [142, 280, 'f'] }), kettlebell(-82)([224, 122]), circle(270, 262, 28), line('M244 254Q270 268 296 254', 1.8)],
  'circuit-training-vigorous': [ground(), box(214, 230, 86, 60, 2), man({ h: [138, 140], t: 26, n: -14, near: [208, 92, 'd'], far: [214, 88, 'd'], leg: [172, 202, 'f', 10], leg2: [186, 206, 'f', 10] }), arrow([70, 280], [92, 190], -20), line('M20 110h30M14 134h24', 2)],
  'boot-camp': [ground(), box(196, 122, 14, 170, 0), box(276, 122, 14, 170, 0), box(184, 112, 118, 12, 2), man({ h: [126, 172], t: 14, n: -14, near: [196, 104, 'd'], far: [202, 102, 'd'], leg: [84, 272, 'f', 40], leg2: [178, 214, 'f', -20] })],
  aerobics: [ground(), man({ h: [152, 162], t: 0, near: [128, 146, 'b'], far: [196, 56, 'f'], leg: [148, 280, 'f'], leg2: [180, 212, 'f', 10] })],
  'aerobics-low-impact': [ground(), man({ h: [160, 166], arms: [[70, 96, 'd'], [250, 96, 'd']], legs: [[128, 280, 'b'], [216, 272, 'f', 10]] })],
  'step-aerobics': [ground(), box(150, 262, 140, 30, 4), man({ h: [156, 142], t: 6, near: [126, 140, 'b'], far: [216, 100, 'd'], leg: [196, 250, 'f'], leg2: [120, 256, 'f', 34] })],
  zumba: [ground(), man({ h: [156, 170], t: -8, n: 8, arms: [[64, 60, 'd'], [252, 112, 'd']], legs: [[104, 280, 'b'], [204, 280, 'f', 0]] }), line('M268 40v34M268 40l18 6v32', 2.4), oval(262, 76, 7, 5, -20, 2.4), oval(280, 80, 7, 5, -20, 2.4)],
  'hula-hoop': [ground(), man({ h: [160, 166], t: 6, arms: [[84, 84, 'd'], [246, 88, 'd']], legs: [[134, 280, 'b'], [186, 280, 'f']] }), line('M130 144C40 150 40 184 160 188S280 150 190 144', 6)],
  trampoline: [line('M58 252L44 300M262 252L276 300M118 266L112 304M202 266L208 304', 4), oval(160, 250, 116, 20), oval(160, 250, 98, 14, 0, 1.8), man({ h: [160, 122], arms: [[82, 28, 'u'], [238, 28, 'u']], legs: [[116, 210, 'b', 50], [204, 210, 'f', 50]] })],
  'swimming-freestyle-front-crawl': crawl,
  'swimming-slow': [man({ h: [150, 196], t: 84, n: -4, near: [262, 128, 'u'], far: [250, 232, 'd'], leg: [36, 200, 'd', 80], leg2: [40, 212, 'd', 80] }), water(204)],
  'swimming-fast': [...crawl, line('M18 176l-10 -14M34 172l-4 -18M50 176l6 -16', 2)],
  breaststroke: [man({ h: [160, 230], arms: [[56, 176, 'u'], [264, 176, 'u']], legs: [] }), water(178)],
  backstroke: [man({ h: [172, 210], t: -84, n: -4, near: [64, 126, 'u'], far: [130, 220, 'd'], leg: [290, 206, 'u', -50], leg2: [292, 212, 'u', -50] }), water(212)],
  'butterfly-stroke': [man({ h: [160, 218], arms: [[40, 126, 'u'], [280, 126, 'u']], legs: [] }), water(178)],
  'treading-water': [man({ h: [160, 214], arms: [[60, 170, 'd'], [260, 170, 'd']], legs: [] }), water(158), line('M52 186q-14 10 0 20M268 186q14 10 0 20', 2)],
  'water-aerobics': [man({ h: [160, 196], arms: [[92, 60, 'u'], [228, 60, 'u']], legs: [] }), water(182)],
  'water-walking': [man({ ...walk, h: [152, 176], near: [116, 172, 'b'], far: [206, 136, 'd'] }), water(182)],
};
