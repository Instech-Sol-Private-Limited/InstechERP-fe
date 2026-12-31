import { plate } from './plate.js';
import { sword, scabbard, guardShield, circlet, mantle, fauld, groom, cape, wings } from './gear.js';
/* Rank follows the job (silhouette), suit follows the month (material). Same armour for men and women: only the measurements differ. */
const n = v => { const s = v.toFixed(4); return v < 0 ? `(${s})` : s; };
/* rest-pose landmarks of the two base bodies, metres: shoulder ax/sy/sz, elbow, wrist, knee, ... */
const K = { m: { neck: 1.545, sh: 1.47, waist: 1.13, hip: 1.0, face: 1.675, ax: .212, sy: 1.455, sz: -.065, el: .463, wr: .706, kx: .114, ky: .535, s: 22, bo: .036, fl: .07, R: .124, ah: .05 },
  f: { neck: 1.505, sh: 1.415, waist: 1.115, hip: 1.0, face: 1.635, ax: .152, sy: 1.418, sz: -.054, el: .392, wr: .641, kx: .111, ky: .53, s: -16, bo: .046, fl: .015, R: .112, ah: .055 } };
/* overlapping lames: each strip swells to a lip, then steps back under the next; the step is shaded */
const fr = (v, s) => `((${v})/${n(s)}-floor((${v})/${n(s)}))`;
const lame = (v, s, h) => ({ bump: `${n(h)}*${fr(v, s)}*(1.-smoothstep(.93,1.,${fr(v, s)}))`, ao: `1.-.72*(1.-smoothstep(.02,.2,${fr(v, s)}))`, lip: fr(v, s) });
const dist = (x, y, z, k = '1.') => `sqrt((x-${n(x)})*(x-${n(x)})+(y-${n(y)})*(y-${n(y)})*${k}+(z-${n(z)})*(z-${n(z)}))`;
const dist2 = (x, y) => `sqrt((x-${n(x)})*(x-${n(x)})+(y-${n(y)})*(y-${n(y)})*.62)`;
export const PL = {
  under: k => ({ f: `min(min(${n(k.neck - .015)}-y,y-.06),${n(k.wr - .01)}-x)`, off: .0055, it: 4, lv: 0, cloth: 1, rim: 0 }),
  glove: k => ({ f: `x-${n(k.wr - .06)}`, off: .0042, it: 1, lv: 0, cloth: 1, rim: .002 }),
  breast: (k, { low = 0 } = {}) => ({ f: `smin(smin(y-${n(k.waist + low)}+min(.045,x*.32)*(z>0.?-1.:0.)+.03,${n(k.neck - .03)}-y-max(0.,z)*.62,.03),${dist2(k.ax + k.ah, k.sy - .005)}-.080+(x>${n(k.ax + k.ah)}?-9.:0.),.03)`, off: k.bo, it: k.s, puff: `.012*max(0.,1.-x*7.)*smoothstep(0.,.06,z)${k === K.f ? '+.020/(1.+x*x*900.)*smoothstep(1.19,1.28,y)*(1.-smoothstep(1.30,1.40,y))*smoothstep(0.,.05,z)' : ''}` }),
  collar: k => ({ f: `smin(smin(y-${n(k.neck - .078)}+max(0.,z)*.26+x*.10,${n(k.neck + .012)}-y-max(0.,z)*.25,.015),.125-x,.02)`, off: .019, it: 14, puff: `-.10*max(0.,${n(k.neck - .05)}-y)`, ...lame('-y+z*.35', .034, .003) }),
  tasset: k => ({ f: `smin(smin(smin(y-.765+pow(abs(x-.112)*7.,2.)*.05,${n(k.hip - .03)}-y,.02),x-.014,.03),z+.05,.03)`, off: k === K.f ? .022 : .027, it: 24, puff: `${n(k.fl * .7)}*max(0.,.95-y)`, ...lame('-y-abs(x-.112)*.15', .056, .007) }),
  belt: k => ({ f: `.021-abs(y-${n(k.waist - .062)}+z*.10)`, off: k === K.f ? .040 : .036, it: 14, rim: .003, mark: undefined }),
  cuisse: k => ({ f: `smin(smin(y-.60,.86-y,.02),z+.05,.02)`, off: .021, it: 16, bump: `.0034*max(0.,1.-abs(x-${n(k.kx)})*45.)*(z>0.?1.:0.)` }),
  poleyn: k => ({ f: `.082-sqrt((y-${n(k.ky)})*(y-${n(k.ky)})*1.25+(x-${n(k.kx)})*(x-${n(k.kx)})*.55)-(z<-.045?1.:0.)*.2`, off: .03, it: 12, puff: `.020*max(0.,1.-sqrt((y-${n(k.ky)})*(y-${n(k.ky)})+(x-${n(k.kx)})*(x-${n(k.kx)})*.5)*13.)`, bump: `.0035*max(0.,1.-abs(y-${n(k.ky)})*60.)` }),
  greave: k => ({ f: `smin(y-.098,.478-y-(z<0.?.04:0.),.01)`, off: .027, it: 14, puff: '.32*max(0.,.18-y)', bump: `.004*max(0.,1.-abs(x-${n(k.kx)})*45.)*(z>0.?1.:0.)` }),
  sabaton: k => ({ f: `smin(.122-y,y-.020,.01)`, off: .0065, it: 5, from: 'villager', re: /Feet/, low: .02, lv: 1, ...lame('z', .034, .005) }),
  vambrace: k => ({ f: `smin(x-${n(k.el + .052)},${n(k.wr - .012)}-x,.01)`, off: .019, it: 8, bump: `.003*max(0.,1.-abs(z-${n(k.sz)})*45.)*(y>${n(k.sy)}?1.:0.)` }),
  couter: k => ({ f: `.060-sqrt((x-${n(k.el)})*(x-${n(k.el)})+(y-${n(k.sy)})*(y-${n(k.sy)})*.3+(z<${n(k.sz)}?0.:(z-${n(k.sz)})*(z-${n(k.sz)})*.6))`, off: .026, it: 10, puff: `.014*max(0.,1.-abs(x-${n(k.el)})*20.)`, bump: `.003*max(0.,1.-abs(x-${n(k.el)})*60.)` }),
  rerebrace: k => ({ f: `smin(x-${n(k.ax + .06)},${n(k.el - .04)}-x,.01)`, off: .017, it: 10, ...lame('x', .05, .004) }),
  gauntlet: k => ({ f: `smin(x-${n(k.wr - .055)},${n(k.wr + .012)}-x,.008)`, off: .017, it: 8, puff: `max(0.,${n(k.wr)}-x)*.30` }),
  back: k => ({ f: `smin(smin(x-${n(k.wr + .012)},${n(k.wr + (k === K.f ? .076 : .096))}-x,.01),y-${n(k.sy + (k === K.f ? -.004 : -.004))},.01)`, off: .013, it: 14, lv: 1, rim: .0025, ...lame('x', .03, .003) }),
  p0: (k, o) => ({ f: `smin(${n(k.R * o.big)}-${dist(k.ax + .018, k.sy + .07, k.sz)},x-${n(k.ax - .078)},.03)`, off: .022 + .012 * o.big, it: 22, puff: `.020*max(0.,1.-${dist(k.ax + .018, k.sy + .07, k.sz)}*7.)` }),
  p1: (k, o) => ({ f: `smin(${n(k.R * o.big + .028)}-${dist(k.ax + .018, k.sy + .07, k.sz)},x-${n(k.ax - .012)},.03)`, off: .021 + .011 * o.big, it: 22 }),
  p2: (k, o) => ({ f: `smin(${n(k.R * o.big + .054)}-${dist(k.ax + .018, k.sy + .07, k.sz)},x-${n(k.ax + .01)},.03)`, off: .013 + .010 * o.big, it: 22 }),
  scarf: k => ({ f: `min(y-${n(k.neck - .045)}+max(0.,z)*.3,sqrt(x*x*1.75+(y-${n(k.face)})*(y-${n(k.face)}))*(z>0.?1.:9.)-.083)+(x>.16?-9.:0.)`, off: .036, it: -12, rim: .003, puff: `-.011*(1.-smoothstep(${n(k.neck - .02)},${n(k.neck + .045)},y))`, cloth: 1, bump: `.0022*sin((y*1.4+x*.9)*95.)*max(0.,min(1.,(${n(k.face - .05)}-y)*14.))` }),
};
export const RANKS = ['Recruit', 'Guard', 'Knight', 'Commander', 'High command'], SUITS = ['Standard', 'Rare', 'Epic', 'Legendary', 'Mythic'];
/* a: main plates. b: second plates (skirt, arms, thighs). p: pauldrons and shield face. [colour, metalness, roughness] */
const T = [
  { a: ['#9aa2ac', 1, .40], b: ['#848c96', 1, .42], p: ['#9aa2ac', 1, .40], sh: ['#59626e', .35, .5], cloth: '#4f5864', soft: '#8b8f94', deep: '#30353d', leather: '#6b4a33', fit: '#aab1ba', blade: '#cdd4dc', wrap: '#4a3020' },
  { a: ['#b7c4d6', 1, .29], b: ['#9dacc3', 1, .32], p: ['#1d54ab', .45, .30], sh: ['#1d54ab', .4, .34], cloth: '#1b4fa6', soft: '#33589a', deep: '#17243c', leather: '#43301f', fit: '#d3dce7', blade: '#dfe7f0', wrap: '#18376f', trim: '#d3dce7', trim2: '#2a66c4', tw: .010 },
  { a: ['#6a5ca4', 1, .32], b: ['#4d4866', 1, .35], p: ['#7668b4', 1, .30], sh: ['#4a2f9c', .5, .34], cloth: '#412775', soft: '#5a3f98', deep: '#1e1930', leather: '#2f2440', fit: '#dcd8ee', blade: '#dcd6f2', wrap: '#33215e', trim: '#cfc8ea', tw: .006, line: 1 },
  { a: ['#f0c368', 1, .31], b: ['#e6dac3', .15, .32], p: ['#f0c368', 1, .25], sh: ['#0f5f42', .25, .36], cloth: '#0d5a40', soft: '#12684a', deep: '#14241d', leather: '#4b2a1a', fit: '#f4cd7c', blade: '#efe9dc', wrap: '#0d4a35', trim: '#f6cf80', trim2: '#e2ad4c', tw: .010, line: 1, lip: 1 },
  { a: ['#474752', 1, .34], b: ['#363640', 1, .37], p: ['#52525f', 1, .31], sh: ['#30303a', .8, .36], cloth: '#7d121c', soft: '#5d1219', deep: '#17171d', leather: '#211d22', fit: '#7f7a86', blade: '#8d8a96', wrap: '#5a1016', trim: '#8a8490', tw: .006, line: 1, glow: '#ff3d18' }];
const M2 = /collar|fauld|tasset|cuisse|rerebrace|couter|gauntlet|p2/, PAD = /^p[01]$/, GLOW = /breast|p0|p1|fauld|tasset|greave|vambrace|collar/;
const HALF = ['breast', 'collar', 'fauld', 'p0', 'p1', 'vambrace', 'couter', 'greave', 'poleyn', 'sabaton'], FULL = ['breast', 'collar', 'fauld', 'tasset', 'p0', 'p1', 'p2', 'rerebrace', 'couter', 'vambrace', 'gauntlet', 'back', 'cuisse', 'poleyn', 'greave', 'sabaton'];
const SETS = [
  [['breast', 'collar', 'p0'], ['breast', 'collar', 'p0'], ['breast', 'collar', 'p0'], ['breast', 'collar', 'p0', 'vambrace'], ['breast', 'collar', 'p0', 'vambrace']],
  [['breast', 'collar', 'p0'], ['breast', 'collar', 'p0', 'vambrace'], ['breast', 'collar', 'p0', 'p1', 'vambrace'], ['breast', 'collar', 'p0', 'p1', 'vambrace'], ['breast', 'collar', 'p0', 'p1', 'vambrace']],
  Array(5).fill(HALF), Array(5).fill(FULL), Array(5).fill(FULL)];
const hip = s => { const k = s === 'l' ? 1 : -1; return { side: s, from: 'pelvis', at: [k * .27, .07, .06], pole: [k * 1, .1, -.55], fingers: [-k * .55, -.75, .45], thumb: [-k * .3, .5, .8] }; };
const down = (s, o = 0, z = .1) => { const k = s === 'l' ? 1 : -1; return { side: s, from: 'pelvis', at: [k * (.37 + o), -.05, z], pole: [k * .5, 0, -1], fingers: [k * .1, -1, .15], thumb: [0, .1, 1] }; };
const post = (s, x, y, z) => { const k = s === 'l' ? 1 : -1; return { side: s, at: [k * x, y, z], pole: [k * .8, -.6, -.4], fingers: [-k * .35, .05, 1], thumb: [0, 1, 0] }; };
const guard = { side: 'l', from: 'spine_02', at: [.33, -.13, .24], pole: [1, -.6, -.2], fingers: [-1, .1, .2], thumb: [0, 1, 0] };
const rest = { side: 'l', from: 'pelvis', at: [.235, .125, .10], pole: [1, .1, -.6], fingers: [-.25, -.45, .85], thumb: [-.9, .2, .1] };
export const PEOPLE = {
  rafe: { skin: [.62, .5, .42], hairCol: '#1c1512', hair: ['Hair_Buzzed', 'Hair_Beard'] },
  theo: { skin: [1.35, 1.25, 1.2], hairCol: '#5e3d22', hair: ['Hair_SimpleParted'] },
  smith: { skin: [1.02, .92, .87], hairCol: '#2a1c14', hair: ['Hair_SimpleParted', 'Hair_Beard'] },
  omar: { skin: [.9, .79, .72], hairCol: '#16110f', hair: ['Hair_Buzzed'] },
  iris: { f: 1, skin: [1.55, 1.5, 1.6], hairCol: '#5f2a17', hair: ['Hair_Tied'] },
  noor: { f: 1, skin: [.78, .68, .6], hairCol: '#17110f', hair: ['Hair_Long'] },
  sage: { f: 1, skin: [.95, .85, .8], hairCol: '#1d1512', hair: ['Hair_Tied'] },
  amal: { f: 1, skin: [1.2, 1.1, 1.08], hairCol: '#1d1512', hair: [], scarf: 1 } };
export function soldier(id, r, t) {
  const h = PEOPLE[id], sex = h.f ? 'f' : 'm', k = K[sex], c = T[t], g = [], big = [.80, .90, 1, 1.05, 1.1][r], heavy = r > 1;
  const mat = m => ({ col: m[0], metal: m[1], rough: m[2] }), lt = c.tw && c.line;
  if (heavy) g.push(plate({ ...PL.under(k), col: c.deep, metal: 0, rough: .8, name: 'under' }));
  g.push(plate({ ...PL.glove(k), col: heavy || t === 4 ? c.deep : c.leather, metal: 0, rough: .62, name: 'glove' }));
  for (const p of SETS[r][t]) {
    if (h.scarf && r === 0 && p === 'collar') continue;
    if (p === 'fauld') { g.push(fauld({ bot: r === 2 ? .855 : .925, step: r === 2 ? .057 : .05, col: c.b, fit: c.trim2 || c.trim || c.fit, lip: c.lip, glow: c.glow, w: h.f && r > 2 ? .95 : 1 })); continue; }
    const d = PL[p](k, { big, low: r < 2 ? -.05 : 0 });
    if (r === 0 && p === 'collar' && t < 3 || r === 2 && p === 'sabaton') Object.assign(d, { bump: '0.', ao: '1.', lip: undefined });
    const lea = r === 0 && t < 3 && p !== 'collar', clo = r === 0 && t < 3 && p === 'collar', boot = r === 2 && p === 'sabaton'; // recruits wear a leather jerkin until the suit is Legendary
    const small = /back|sabaton|gauntlet|couter|poleyn|collar|p2/.test(p), tw = (c.tw || .009) * (small ? .7 : 1), line = lt && !small && !/fauld|tasset|rerebrace/.test(p);
    const look = boot ? { col: t ? c.leather : '#4a3222', metal: 0, rough: .5 } : clo ? { col: c.soft, metal: 0, rough: .8, trim: undefined } : lea ? { col: t === 2 ? '#3a2a55' : c.leather, metal: 0, rough: .55, trim: t ? c.trim2 || c.trim : '#3d2a1e', tw: .011, tr: t ? .3 : .6 } : { ...mat(M2.test(p) ? c.b : PAD.test(p) ? c.p : p === 'back' || p === 'sabaton' ? c.b : c.a), trim: p === 'back' || r === 2 && p === 'sabaton' ? undefined : M2.test(p) && c.trim2 ? c.trim2 : c.trim, tw, line };
    const gl = c.glow && GLOW.test(p) ? { glow: c.glow, gk: 1.25, gf: line ? `1.-smoothstep(.0009,.0021+length(fwidth(p))*.3,abs(F_(p)-${n(tw + .0075)}))` : `(1.-smoothstep(.0,.0014,abs(F_(p)-${n(tw + .004)})))*.8` } : {};
    g.push(plate({ ...look, ...d, ...(c.lip ? {} : { lip: undefined }), ...gl, name: p }));
  }
  if (r < 2) g.push(plate({ ...PL.belt(k), col: t === 4 ? '#1b181c' : '#3a271b', metal: 0, rough: .5, name: 'belt', trim: c.fit, tw: 0, mark: `max(x,abs(y-${n(k.waist - .062)}+z*.10))-.024+(z>0.?0.:1.)` }));
  if (h.scarf) g.push(plate({ ...PL.scarf(k), col: ['#6a717b', '#1d4f9f', '#4b2a8c', '#0c5a3e', '#7c0f18'][t], metal: 0, rough: .85, name: 'scarf' }));
  if (r > 2 || r > 0 && t > 1 || t > 2) g.push(cape({ col: c.cloth, len: [.62, .80, .98, 1.14, 1.27][r], flare: [1.15, 1.25, 1.35, 1.5, 1.7][r], trim: t ? c.trim2 || c.trim : undefined, lining: c.cloth, wide: r > 2 ? 1.12 : 1.02, blow: r > 2 ? .1 : 0, pleats: r > 2 ? 9 : 7, glow: c.glow }));
  if (t === 4 && r > 2) g.push(wings({ n: [0, 0, 0, 6, 8][r], len: [.42, .46, .50, .54, .56][r] }));
  if (r === 4) g.push(mantle({ col: c.a, fit: c.trim || c.fit, glow: c.glow, lining: c.cloth, neck: k.neck }));
  g.push(groom);
  const B = { col: c.blade, fit: c.fit, wrap: c.wrap, core: c.glow };
  let ik = [], mix = ['A_TPose', 0, r > 2 ? .1 : .3];
  if (r === 0) { ik = [rest, down('r')]; mix = ['A_TPose', 0, .5]; g.push(scabbard({ ...B, leather: t ? c.cloth : '#4a3020', at: h.f ? [.215, .985, .03] : [.205, .995, .035] })); }
  if (r === 1) { ik = [guard, post('r', .42, .90, .16)]; g.push(guardShield('l', { kind: 'round', w: .50, ...shd(c), core: c.glow }), sword('r', { ...B, plant: 1, w: .046, guard: .17, dir: [.03, 1, 0] })); }
  if (r === 2) { ik = [guard, post('r', .46, .95, .2)]; g.push(guardShield('l', { w: .43, tall: .60, ...shd(c), core: c.glow }), sword('r', { ...B, plant: 1, w: .052, guard: .20, grip: .16, dir: [-.02, 1, 0] })); }
  if (r === 3) { ik = [post('r', .5, 1.02, .22), hip('l')]; g.push(sword('r', { ...B, plant: 1, w: .056, guard: .23, grip: .19, dir: [-.03, 1, 0] })); }
  if (r === 4) { ik = [post('r', .035, 1.10, .37), post('l', .035, 1.01, .37)]; g.push(sword('r', { ...B, plant: 1, w: .078, guard: .30, grip: .30, up: -.055, ornate: 1, fuller: .66, dir: [0, 1, 0] }));
    g.push(circlet({ col: ['#c3cad3', '#dfe7f0', '#dcd6f0', '#f6cf80', '#8d8794'][t], gem: [['#5b6675'], ['#1f5fc0'], ['#6a45d0'], ['#0f6a48'], ['#ff3d18', 1]][t], hair: h.hair, pad: h.scarf ? .027 : 0 })); }
  const R = 'ranger', V = 'villager', pal = { a: c.soft, b: c.deep, c: c.leather, m: c.fit, mr: .3 }; // no bare hands: gloves replace the skin of the arms
  const parts = heavy ? [{ from: V, re: /Feet/, maxY: .042, pal: { ...pal, c: r > 2 ? c.deep : c.leather } }] : [{ from: R, re: SETS[r][t].includes('vambrace') ? /Body(?!_Belt)|Arms(_1)?$|Legs|Feet/ : /Body(?!_Belt)|Arms(_1)?$|Bracer|Legs|Feet/, pal }];
  const z = r / 4, m = (a, b) => a + (b - a) * z;
  return { sex, parts, hair: h.hair, skin: h.skin, hairCol: h.hairCol, yaw: [16, -14, -14, 12, 0][r], pose: { low: 'Idle_Loop', lt: .3, mix, ik }, size: [.86, .92, .975, 1.03, 1.09][r],
    build: h.f ? { sh: m(1, 1.14), chest: m(.95, 1.03), waist: m(1, 1.04), hip: m(.98, .89), arm: m(.94, 1.06), fore: m(.94, 1.04), thigh: m(.94, .87), calf: m(1, 1.03), head: m(1.06, 1) } : { sh: m(.92, 1.12), chest: m(.92, 1.06), waist: m(.92, .98), arm: m(.86, 1.02), fore: m(.9, 1.05), thigh: m(.92, 1.0), calf: m(.95, 1), head: m(1.06, 1.02) }, gear: g };
}
const shd = c => ({ col: c.sh[0], metal: c.sh[1], rough: c.sh[2], fit: c.trim || c.fit });
