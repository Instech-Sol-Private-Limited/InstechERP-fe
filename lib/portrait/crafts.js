// What makes the card of every designation its own: colour, emblem and landscape. The backend says which craft a job belongs to.
import { INK, f } from './ink';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const inks = (main) => ({ main, deep: mix(main, '#0B0D12', 0.42), dark: mix(main, '#0B0D12', 0.64), pale: mix(main, '#FBF4EA', 0.78), wash: mix(main, '#FBF6EE', 0.9), light: mix(main, '#F6EEE2', 0.45), second: '#F1E7D4' });

// Emblems on a field of 20 by 20 around the middle.
const ring = (r) => `M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0Z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const spokes = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), p = (r, q) => `${f(c * r - s * q)} ${f(s * r + c * q)}`; return `M${p(2, -0.9)}L${p(11, -0.9)}L${p(11, 0.9)}L${p(2, 0.9)}Z`; }).join('');
const EMBLEMS = {
  code: 'M-5 -7L-2.6 -4.8L-7.6 0L-2.6 4.8L-5 7L-12 0ZM5 -7L2.6 -4.8L7.6 0L2.6 4.8L5 7L12 0ZM1 -9L3.4 -9L-1 9L-3.4 9Z',
  front: 'M-7 -10L9 3L2 4L6 11L2.4 12.6L-1.4 5.4L-7 10Z',
  server: `${box(-9, -10, 18, 5.4)}${box(-9, -2.7, 18, 5.4)}${box(-9, 4.6, 18, 5.4)}M4 -8.3h3v2h-3zM4 -1h3v2h-3zM4 6.3h3v2h-3z`,
  mobile: 'M-6.5 -11h13v22h-13zM-4.5 -8.4v14.8h9v-14.8zM-1.6 8h3.2v1.6h-3.2z',
  site: `${box(-10, -10, 9, 9)}${box(1, -10, 9, 4)}${box(1, -4, 9, 14)}${box(-10, 1, 9, 9)}`,
  shop: 'M-8 -4L8 -4L10 10L-10 10ZM-5 -4C-5 -13 5 -13 5 -4L3 -4C3 -10 -3 -10 -3 -4Z',
  ai: 'M-2 -11C-1 -3 1 -1 9 0C1 1 -1 3 -2 11C-3 3 -5 1 -13 0C-5 -1 -3 -3 -2 -11ZM8 -11C8.4 -8 9 -7.4 12 -7C9 -6.6 8.4 -6 8 -3C7.6 -6 7 -6.6 4 -7C7 -7.4 7.6 -8 8 -11Z',
  cloud: 'M-7 8C-14 8 -14 -2 -7.500 -2C-7.500 -10 4 -11 5 -4C13 -5 13 8 6 8Z',
  test: 'M-10 -3A7.500 7.500 0 1 0 5 -3A7.500 7.500 0 1 0 -10 -3ZM-7 -3A4.500 4.500 0 1 1 2 -3A4.500 4.500 0 1 1 -7 -3ZM2.600 4.600L5 2.400L11.500 9L9 11.400Z',
  design: 'M0 12L-7 -1L-3.500 -11L3.500 -11L7 -1ZM-.7 7L-.7 1.800A2 2 0 1 1 .7 1.800L.7 7Z',
  art: 'M0 -12C5 -5 8 -1 8 4A8 8 0 0 1 -8 4C-8 -1 -5 -5 0 -12ZM-5 4A5 5 0 0 0 0 9L0 7.200A3.200 3.200 0 0 1 -3.200 4Z',
  words: 'M-10 12L-6 2C-5 -6 2 -11 11 -11C10 -7 8 -6 7 -4L3.500 -3L6 -2C4 2 0 5 -5 5L-8 12Z',
  search: `${ring(11)}${ring(8.4)}M4.800 -4.800L1.800 1.800L-4.800 4.800L-1.800 -1.800Z`,
  chart: `${box(-10, 2, 5, 8)}${box(-2.5, -4, 5, 14)}${box(5, -10, 5, 20)}`,
  plan: 'M-7.500 -12h2.400v24h-2.400zM-4 -11C0 -14 4 -7 10 -10L10 2C4 5 0 -2 -4 1Z',
  deal: 'M-11 -5h22v6h-8v-1.500h-6v1.500h-8zM-11 2.500h8v1.500h6v-1.500h8v7.500h-22zM-4.500 -5v-4.500h9v4.500h-2.200v-2.400h-4.600v2.400z',
  people: 'M0 11C-17 -1 -9 -14 0 -6C9 -14 17 -1 0 11Z',
  money: `${ring(11)}${ring(8.6)}M0 -6L5 0L0 6L-5 0Z`,
  command: `${ring(8.6)}${ring(6.2)}${spokes}`,
  office: 'M-11 0A5.500 5.500 0 0 1 -.4 -1.500L12 -1.500L12 5.500L9 5.500L9 1.800L6.500 1.800L6.500 4.500L3.800 4.500L3.800 1.800L-.4 1.800A5.500 5.500 0 0 1 -11 0ZM-7.800 0A2 2 0 1 0 -3.800 0A2 2 0 1 0 -7.800 0Z',
  launch: 'M0 -13C5 -8 5.500 -2 4.500 4L9 8L9 12L3.500 9L-3.500 9L-9 12L-9 8L-4.500 4C-5.500 -2 -5 -8 0 -13ZM-2 -4A2 2 0 1 0 2 -4A2 2 0 1 0 -2 -4Z',
};
export const motif = (k, r, fill, sw = 0) => `<g transform="scale(${f(r / 11 * 10) / 10})"><path d="${EMBLEMS[k] || EMBLEMS.office}" fill="${fill}" fill-rule="${k === 'command' ? 'nonzero' : 'evenodd'}"${sw ? ` stroke="${INK}" stroke-width="${f((sw * 11) / r)}" stroke-linejoin="round" paint-order="stroke"` : ''}/></g>`;

const CRAFTS = {
  code: ['#24508F', 'city'], front: ['#C2402A', 'dunes'], server: ['#3F5566', 'peaks'], mobile: ['#0E7C86', 'sea'], site: ['#2F6F4E', 'pines'],
  shop: ['#6E7F1E', 'city'], ai: ['#6A3FA0', 'peaks'], cloud: ['#2C7DAE', 'sea'], test: ['#0F6E65', 'peaks'], design: ['#A8327D', 'dunes'],
  art: ['#CF5A22', 'sea'], words: ['#7A4A2B', 'pines'], search: ['#B87514', 'dunes'], chart: ['#55662E', 'peaks'], plan: ['#233F78', 'pines'],
  deal: ['#9A2C34', 'city'], people: ['#C0505F', 'dunes'], money: ['#8A6A12', 'city'], command: ['#0B5347', 'sea'], office: ['#6B6257', 'pines'], launch: ['#4B2E82', 'peaks'],
};
// The position decides the clothes.
const OUTFITS = ['hoodie', 'long', 'blazer', 'suit', 'band'];
export function craftOf(craft, rank) {
  const key = CRAFTS[craft] ? craft : 'office';
  return { craft: key, motif: key, c: inks(CRAFTS[key][0]), scene: CRAFTS[key][1], outfit: OUTFITS[rank] || OUTFITS[1] };
}
export const CRAFT_IDS = Object.keys(CRAFTS);
