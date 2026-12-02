import { clamp, lerp, smoothstep } from '../core/math.js';

// The film's palette is gouache: warm cream paper, blue-green sea, eucalyptus
// greens, coral roofs, lavender shadows, and one very warm light. These keys
// are the three bakes; everything else is mixed between them at runtime.
const GOLDEN = {
  key: 'golden',
  skyTop: '#2462a3',
  skyUpper: '#5a9dcb',
  skyMid: '#a1cbd7',
  skyLow: '#eee3c1',
  skyHaze: '#f7e6b2',
  sun: '#fff3bf',
  sunGlow: '#ffd985',
  cloudHi: '#fffaf0',
  cloudLight: '#f4e9d6',
  cloudMid: '#c9c4dd',
  cloudShade: '#9a9ac4',
  cloudDeep: '#777cad',
  seaDeep: '#1f6f82',
  seaMid: '#3b969d',
  seaLight: '#86c7c2',
  seaGlint: '#fff1c1',
  farLand: '#7da998',
  farLandLight: '#aec7a3',
  farLandShade: '#628b89',
  midLand: '#507f5e',
  midLandLight: '#80aa61',
  midLandShade: '#35604c',
  field: '#709b4c',
  fieldLight: '#a7c46b',
  fieldShade: '#476f45',
  grassDark: '#285a3f',
  grass: '#4f8c46',
  grassLight: '#9ac45b',
  flower: '#f8f0cf',
  flowerWarm: '#f3c85b',
  flowerPink: '#e9959c',
  road: '#e8d2a7',
  roadLight: '#f8eac4',
  roadShade: '#bfa27c',
  roadInk: '#7c654d',
  ink: '#3b2b25',
  inkSoft: '#645044',
  white: '#fff8e6',
  cream: '#f5e8c9',
  paper: '#eadbbd',
  shadow: '#554f88',
  warmShadow: '#7e5470',
  roof: '#c6543c',
  roofDark: '#8e3b36',
  brass: '#d7a73c',
  brassLight: '#fff0a3',
  saddle: '#6a4636',
  ui: '#fff3d4',
  uiInk: '#3a2b24',
  boat: '#f8eed3',
  window: '#fff0b3',
  lighthouse: '#f7ead4',
  lighthouseRed: '#bd4d3d',
  skyMix: 0,
};

const SUNSET = {
  ...GOLDEN,
  key: 'sunset',
  skyTop: '#4b528d',
  skyUpper: '#8b76a7',
  skyMid: '#d58d92',
  skyLow: '#f6c48e',
  skyHaze: '#ffd99d',
  sun: '#fff0b0',
  sunGlow: '#ffb46e',
  cloudHi: '#ffe7d0',
  cloudLight: '#f4c6b2',
  cloudMid: '#c69bb6',
  cloudShade: '#8e7aa5',
  cloudDeep: '#6b628f',
  seaDeep: '#304e72',
  seaMid: '#5a7d94',
  seaLight: '#b6b9b2',
  seaGlint: '#ffd592',
  farLand: '#7a7d83',
  farLandLight: '#b5a08b',
  farLandShade: '#5c6178',
  midLand: '#586858',
  midLandLight: '#8e9962',
  midLandShade: '#3b514b',
  field: '#747847',
  fieldLight: '#a99a61',
  fieldShade: '#4a5545',
  grassDark: '#293f3a',
  grass: '#4d6148',
  grassLight: '#87965b',
  flower: '#ffe5bd',
  flowerWarm: '#f3a95b',
  flowerPink: '#d9878b',
  road: '#cba88e',
  roadLight: '#f2d4ac',
  roadShade: '#9f7d70',
  roadInk: '#664f4a',
  ink: '#2e2430',
  inkSoft: '#55404a',
  shadow: '#4a3f73',
  warmShadow: '#713f5a',
  roof: '#a9473b',
  roofDark: '#763336',
  boat: '#f5d9ba',
  window: '#ffd489',
  lighthouse: '#f4d9bf',
  skyMix: 0.5,
};

const DUSK = {
  ...SUNSET,
  key: 'dusk',
  skyTop: '#1d2b52',
  skyUpper: '#4e4d75',
  skyMid: '#a16f82',
  skyLow: '#dc9a83',
  skyHaze: '#f0b580',
  sun: '#ffdda0',
  sunGlow: '#d97e5f',
  cloudHi: '#d8c5c3',
  cloudLight: '#b49eae',
  cloudMid: '#7f7695',
  cloudShade: '#585e86',
  cloudDeep: '#3d4d77',
  seaDeep: '#243b58',
  seaMid: '#405e71',
  seaLight: '#7f8f91',
  seaGlint: '#f2b87e',
  farLand: '#555f6b',
  farLandLight: '#8c8276',
  farLandShade: '#3f4b60',
  midLand: '#3f524d',
  midLandLight: '#687251',
  midLandShade: '#2b3d3e',
  field: '#515b41',
  fieldLight: '#7b7651',
  fieldShade: '#343f3b',
  grassDark: '#1d302f',
  grass: '#354b41',
  grassLight: '#637151',
  flower: '#e8cba5',
  flowerWarm: '#d99a58',
  flowerPink: '#b5757e',
  road: '#a78d84',
  roadLight: '#dab69c',
  roadShade: '#7e6872',
  roadInk: '#493d46',
  ink: '#211d2b',
  inkSoft: '#403646',
  shadow: '#332d5b',
  warmShadow: '#563249',
  roof: '#80403e',
  roofDark: '#552f38',
  boat: '#d6beaa',
  window: '#ffc57c',
  lighthouse: '#e6c8b0',
  skyMix: 1,
};

const NIGHT = {
  ...DUSK,
  key: 'night',
  skyTop: '#0b1429',
  skyUpper: '#192742',
  skyMid: '#3b4869',
  skyLow: '#946b76',
  skyHaze: '#c58b76',
  sun: '#ffe6b0',
  sunGlow: '#c26b58',
  cloudHi: '#8e8ba2',
  cloudLight: '#6b6d8b',
  cloudMid: '#4a5377',
  cloudShade: '#323d63',
  cloudDeep: '#252f52',
  seaDeep: '#12263a',
  seaMid: '#294558',
  seaLight: '#5f7278',
  seaGlint: '#e8b075',
  farLand: '#3a4857',
  farLandLight: '#62676b',
  farLandShade: '#2b3749',
  midLand: '#293b3b',
  midLandLight: '#4c5947',
  midLandShade: '#1e2f31',
  field: '#394435',
  fieldLight: '#5c5e41',
  fieldShade: '#27332f',
  grassDark: '#132525',
  grass: '#263b35',
  grassLight: '#485943',
  flower: '#d5b995',
  flowerWarm: '#bd8552',
  flowerPink: '#9f6573',
  road: '#807275',
  roadLight: '#b69a8d',
  roadShade: '#5e5262',
  roadInk: '#352f3b',
  ink: '#171724',
  inkSoft: '#302c3a',
  shadow: '#1d2242',
  roof: '#5e3438',
  roofDark: '#3e2a34',
  boat: '#ad9e95',
  window: '#ffc174',
  lighthouse: '#c9ad9b',
};

const KEYS = [
  { t: 0, pal: GOLDEN },
  { t: 0.42, pal: SUNSET },
  { t: 0.72, pal: DUSK },
  { t: 1, pal: NIGHT },
];

function parse(hex) {
  if (typeof hex !== 'string') return [0, 0, 0];
  if (hex[0] === '#') {
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const m = hex.match(/[\d.]+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0];
}
function css(rgb, alpha = 1) {
  return alpha >= 1
    ? `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`
    : `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${alpha})`;
}
export function mixHex(a, b, t) {
  const A = parse(a);
  const B = parse(b);
  return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]);
}
export function mixRgb(a, b, t) {
  const A = parse(a);
  const B = parse(b);
  return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
}
export function rgba(hex, alpha = 1) {
  return css(parse(hex), alpha);
}
export function toRgb(hex) {
  return parse(hex);
}

const cache = new Map();
export function paletteAt(t) {
  t = clamp(t, 0, 1);
  const k = Math.round(t * 200) / 200;
  if (cache.has(k)) return cache.get(k);
  let i = 0;
  while (i < KEYS.length - 2 && k > KEYS[i + 1].t) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const u = clamp((k - a.t) / (b.t - a.t));
  const out = {};
  for (const key of Object.keys(a.pal)) {
    if (key === 'key') out.key = u < 0.5 ? a.pal.key : b.pal.key;
    else if (typeof a.pal[key] === 'string' && a.pal[key][0] === '#') out[key] = mixHex(a.pal[key], b.pal[key], u);
    else out[key] = a.pal[key];
  }
  out.dayT = k;
  out.golden = Math.max(0, 1 - Math.abs(k - 0.08) / 0.24);
  out.sunset = Math.max(0, 1 - Math.abs(k - 0.48) / 0.3);
  out.night = smoothstep(0.68, 1, k);
  cache.set(k, out);
  return out;
}

// Fixed bakes. The crossfade between these three gives a continuous day.
export const BAKE_KEYS = [
  { t: 0.08, pal: GOLDEN },
  { t: 0.5, pal: SUNSET },
  { t: 0.86, pal: DUSK },
];
export { GOLDEN, SUNSET, DUSK, NIGHT };
