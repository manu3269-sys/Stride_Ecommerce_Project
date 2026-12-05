export const SHEET_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261116_132032_30242d8c-5062-4d60-8a3d-238f0a2ff788.png&w=2200&q=85';

export const INTRO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261116_131908_b6239896-c077-450c-ad91-575153973fcf.mp4';

export const SW = 2688;
export const SH = 1520;
export const BH = (849 + 8) / (403 + 8); // ~2.085158

export const FLAVOURS = [
  {
    id: 0,
    name: 'Peanut Cocoa',
    lines: ['PEANUT', 'COCOA'],
    box: [98, 145, 403, 849],
    color: '#b79474',
    bit: 1,
    ingredients: 'Peanuts, oats, dates, cocoa, pea protein, sea salt.',
  },
  {
    id: 1,
    name: 'Berry Oat',
    lines: ['BERRY', 'OAT'],
    box: [620, 145, 402, 849],
    color: '#ab9ac4',
    bit: 0,
    ingredients: 'Oats, blueberries, raspberries, dates, pea protein, almonds.',
  },
  {
    id: 2,
    name: 'Salted Caramel',
    lines: ['SALTED', 'CARAMEL'],
    box: [1137, 145, 402, 849],
    color: '#d1ad6c',
    bit: 2,
    ingredients: 'Dates, cashews, oats, pea protein, sea salt, vanilla.',
  },
  {
    id: 3,
    name: 'Mint Chip',
    lines: ['MINT', 'CHIP'],
    box: [1661, 145, 402, 849],
    color: '#94bdb4',
    bit: 3,
    ingredients: 'Oats, dark chocolate, almonds, pea protein, peppermint oil.',
  },
  {
    id: 4,
    name: 'Strawberry',
    lines: ['STRAWBERRY'],
    box: [2184, 145, 403, 849],
    color: '#d396a7',
    bit: 4,
    ingredients: 'Oats, strawberries, dates, cashews, pea protein, lemon.',
  },
];

export const BITS = [
  [650, 1090, 340, 305], // 0: blueberries and raspberry
  [110, 1125, 280, 255], // 1: chocolate chunks and peanuts
  [1175, 1110, 320, 285], // 2: salted caramel cube
  [1680, 1085, 380, 305], // 3: mint leaves and dark chocolate
  [2280, 1095, 250, 295], // 4: half strawberry
];

export const HERO_BITS = [
  { x: 0.12, y: 0.2, size: 120, rot: -18, bit: 0, hidePhone: false },
  { x: 0.86, y: 0.18, size: 96, rot: 22, bit: 2, hidePhone: true },
  { x: 0.07, y: 0.74, size: 84, rot: 12, bit: 3, hidePhone: false },
  { x: 0.655, y: 0.15, size: 78, rot: -10, bit: 4, hidePhone: true },
  { x: 0.205, y: 0.885, size: 70, rot: 30, bit: 1, hidePhone: true },
];

export const ARC_SLOTS = [
  { dx: 0, dy: 0, h: 430, rz: 0, ry: 0 },
  { dx: 245, dy: 24, h: 330, rz: 4, ry: 16 },
  { dx: 452, dy: 44, h: 312, rz: 8, ry: 26 },
  { dx: 660, dy: 80, h: 296, rz: 12, ry: 34 },
  { dx: 860, dy: 118, h: 280, rz: 15, ry: 40 },
];

export const INSIDE_STEPS = [
  {
    num: '01',
    head: ['REAL FOOD,', 'FIRST'],
    cap: ['Oats, nuts, fruit.', "Nothing you can't say."],
    ry: 0,
  },
  {
    num: '02',
    head: ['PRESSED,', 'NOT BAKED'],
    cap: ['Real ingredients.', 'Clean energy.'],
    ry: 180,
  },
  {
    num: '03',
    head: ['WRAPPED', 'SAME DAY'],
    cap: ['Cold-pressed at dawn.', 'Sealed by noon.'],
    ry: 360,
  },
  {
    num: '04',
    head: [],
    cap: ['12g plant protein.', 'No crash.'],
    ry: 720,
  },
];

export function spriteStyle(box, pad = 0) {
  const x = box[0] - pad;
  const y = box[1] - pad;
  const w = box[2] + 2 * pad;
  const h = box[3] + 2 * pad;
  return {
    backgroundSize: `${(SW / w) * 100}% ${(SH / h) * 100}%`,
    backgroundPosition: `${(x / (SW - w)) * 100}% ${(y / (SH - h)) * 100}%`,
  };
}

export function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mod5(n) {
  return ((n % 5) + 5) % 5;
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexWithAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r},${g},${bl})`;
}

export function cubicBezier(p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u) => ((ay * u + by) * u + cy) * u;
  const sampleDerivX = (u) => (3 * ax * u + 2 * bx) * u + cx;

  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(u) - x;
      if (Math.abs(err) < 1e-6) break;
      const d = sampleDerivX(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    u = clamp(u, 0, 1);
    return sampleY(u);
  };
}

export const easeGlide = cubicBezier(0.25, 0.75, 0.2, 1);
export const easeEntrance = cubicBezier(0.16, 1, 0.3, 1);
export const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
