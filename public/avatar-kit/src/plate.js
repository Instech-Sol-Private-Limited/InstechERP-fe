import { THREE, load } from './engine.js';
/* Fitted plate armour. Every plate is a shell grown from the CC0 base body, so it follows pose and build.
   A plate is a field over rest-pose coordinates (metres, T-pose), written once and run in JS and GLSL: the plate exists where the field is above 0.
   The shell is smoothed (Loop subdivision), cut exactly along field = 0 and given a rolled rim with real thickness. No discard, so MSAA works. */
import { JS } from './field.js';
const cache = {}, shells = {};
async function body(sex, it, from, re) {
  const key = [sex, it, from, re].join(); if (cache[key]) return cache[key];
  const g = await load(`/assets/char/${from}_${sex}.glb`); g.scene.updateMatrixWorld(true); let src; g.scene.traverse(o => { if (o.isSkinnedMesh && (!re || re.test(o.name)) && (!src || o.geometry.attributes.position.count > src.geometry.attributes.position.count)) src = o; });
  const G = src.geometry, P = G.attributes.position, n = P.count, ix = G.index.array;
  const id = new Int32Array(n), map = new Map(); let k = 0; for (let i = 0; i < n; i++) { const s = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 5e3)).join(); if (!map.has(s)) map.set(s, k++); id[i] = map.get(s); }
  let q = new Float64Array(k * 3); for (let i = 0; i < n; i++) { q[id[i] * 3] = P.getX(i); q[id[i] * 3 + 1] = P.getY(i); q[id[i] * 3 + 2] = P.getZ(i); }
  const nb = Array.from({ length: k }, () => new Set()); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [id[ix[i]], id[ix[i + 1]], id[ix[i + 2]]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const pass = f => { const o = q.slice(); for (let i = 0; i < k; i++) { const s = nb[i]; if (!s.size) continue; let X = 0, Y = 0, Z = 0; for (const j of s) { X += q[j * 3]; Y += q[j * 3 + 1]; Z += q[j * 3 + 2]; } o[i * 3] += f * (X / s.size - q[i * 3]); o[i * 3 + 1] += f * (Y / s.size - q[i * 3 + 1]); o[i * 3 + 2] += f * (Z / s.size - q[i * 3 + 2]); } q = o; };
  for (let i = 0; i < Math.abs(it); i++) { pass(.55); if (it > 0) pass(-.57); }
  const N = new Float64Array(k * 3); for (let i = 0; i < ix.length; i += 3) { const a = id[ix[i]] * 3, b = id[ix[i + 1]] * 3, c = id[ix[i + 2]] * 3; const u = [0, 1, 2].map(j => q[b + j] - q[a + j]), v = [0, 1, 2].map(j => q[c + j] - q[a + j]); const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const w of [a, b, c]) for (let j = 0; j < 3; j++) N[w + j] += m[j]; }
  for (let i = 0; i < k; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let j = 0; j < 3; j++) N[i * 3 + j] /= l; }
  // broad plates: relax the normals, so the sheet spans hollows (armpit, chest) instead of folding into them
  if (Math.abs(it) >= 10) for (let r = 0; r < 10; r++) { const o = N.slice(); for (let i = 0; i < k; i++) { const v = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; for (const j of nb[i]) for (let c = 0; c < 3; c++) v[c] += N[j * 3 + c]; const l = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) o[i * 3 + c] = v[c] / l; } N.set(o); }
  const tri = new Int32Array(ix.length); for (let i = 0; i < ix.length; i++) tri[i] = id[ix[i]];
  const first = new Int32Array(k); for (let i = n - 1; i >= 0; i--) first[id[i]] = i;
  return cache[key] = { src, q, N, tri, k, first };
}
/* vertex: [px,py,pz, rx,ry,rz, {bone:weight}] */
const mixV = (L, W) => { const o = [0, 0, 0, 0, 0, 0, {}]; L.forEach((v, n) => { const w = W[n]; for (let j = 0; j < 6; j++) o[j] += v[j] * w; for (const b in v[6]) o[6][b] = (o[6][b] || 0) + v[6][b] * w; }); return o; };
function loop(V, T, smooth = true) {
  const n = V.length, E = new Map(), K = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, O = V.slice();
  for (const t of T) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], k = K(a, b); let r = E.get(k); if (!r) E.set(k, r = { a, b, o: [], i: 0 }); r.o.push(t[(e + 2) % 3]); }
  const nb = Array.from({ length: n }, () => []), bd = Array.from({ length: n }, () => []);
  for (const r of E.values()) { nb[r.a].push(r.b); nb[r.b].push(r.a); if (r.o.length === 1) { bd[r.a].push(r.b); bd[r.b].push(r.a); } r.i = O.length; O.push(smooth && r.o.length === 2 ? mixV([V[r.a], V[r.b], V[r.o[0]], V[r.o[1]]], [.375, .375, .125, .125]) : mixV([V[r.a], V[r.b]], [.5, .5])); }
  if (smooth) for (let i = 0; i < n; i++) { const m = nb[i].length; if (!m) continue; if (bd[i].length) { if (bd[i].length === 2) O[i] = mixV([V[i], V[bd[i][0]], V[bd[i][1]]], [.75, .125, .125]); continue; } const be = m === 3 ? 3 / 16 : 3 / (8 * m); O[i] = mixV([V[i], ...nb[i].map(j => V[j])], [1 - m * be, ...nb[i].map(() => be)]); }
  const R = []; for (const [a, b, c] of T) { const d = E.get(K(a, b)).i, e = E.get(K(b, c)).i, f = E.get(K(c, a)).i; R.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]); } return [O, R];
}
const pick = (V, T, F, m) => { const val = V.map(v => F([v[3], v[4], v[5]])), t = T.filter(t => Math.max(val[t[0]], val[t[1]], val[t[2]]) > -m), M = new Map(), O = []; const g = i => { if (!M.has(i)) { M.set(i, O.length); O.push(V[i]); } return M.get(i); }; return [O, t.map(t => t.map(g))]; };
function shell(key, B, f, off, puff, rim, lv, low) {
  if (shells[key]) return shells[key]; const F = JS(f), U = JS(puff), { q, N, tri, k, first, src } = B, si = src.geometry.attributes.skinIndex, sw = src.geometry.attributes.skinWeight;
  let V = [], T = []; for (let i = 0; i < k; i++) { const p = [q[i * 3], q[i * 3 + 1], q[i * 3 + 2]], o = off + U(p), w = {}; for (let j = 0; j < 4; j++) { const c = 'get' + 'XYZW'[j], x = sw[c](first[i]), b = si[c](first[i]); if (x > 0) w[b] = (w[b] || 0) + x; } V.push([p[0] + N[i * 3] * o, p[1] + N[i * 3 + 1] * o, p[2] + N[i * 3 + 2] * o, ...p, w]); }
  for (let i = 0; i < tri.length; i += 3) if (tri[i] !== tri[i + 1] && tri[i + 1] !== tri[i + 2] && tri[i] !== tri[i + 2]) T.push([tri[i], tri[i + 1], tri[i + 2]]);
  if (low) { const u = V.map((_, i) => i), f = i => { while (u[i] !== i) i = u[i] = u[u[i]]; return i; }, m = {}; for (const t of T) { u[f(t[0])] = f(t[1]); u[f(t[1])] = f(t[2]); } V.forEach((v, i) => { const r = f(i); m[r] = Math.min(m[r] ?? 9, v[4]); }); T = T.filter(t => m[f(t[0])] < low); } // only the pieces that reach the ground (boot without its wrap)
  [V, T] = pick(V, T, F, .06); const n0 = T.length; const L = lv ?? (n0 < 900 ? 2 : n0 < 3500 ? 1 : 0);
  for (let l = 0; l < L; l++) { [V, T] = loop(V, T); [V, T] = pick(V, T, F, l ? .008 : .025); }
  // cut along field = 0
  const val = V.map(v => F([v[3], v[4], v[5]])), cut = new Map(), edge = [], O = [];
  const X = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (cut.has(key)) return cut.get(key); let lo = val[a] > 0 ? a : b, hi = lo === a ? b : a, s = 0, e = 1; const A = V[lo], C = V[hi]; for (let i = 0; i < 9; i++) { const m = (s + e) / 2; F([3, 4, 5].map(j => A[j] + (C[j] - A[j]) * m)) > 0 ? s = m : e = m; } V.push(mixV([A, C], [1 - s, s])); cut.set(key, V.length - 1); return V.length - 1; };
  for (const t of T) { const c = t.map(i => val[i] > 0), n = c[0] + c[1] + c[2]; if (n === 3) { O.push(t); continue; } if (!n) continue; const o = n === 1 ? c.indexOf(true) : c.indexOf(false), a = t[o], b = t[(o + 1) % 3], d = t[(o + 2) % 3], u = X(a, b), v = X(a, d); if (n === 1) { O.push([a, u, v]); edge.push([u, v]); } else { O.push([u, b, d], [u, d, v]); edge.push([v, u]); } }
  // smooth normals
  const nr = V.map(() => [0, 0, 0]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  for (const t of O) { const m = cr(sub(V[t[1]], V[t[0]]), sub(V[t[2]], V[t[0]])); for (const i of t) for (let j = 0; j < 3; j++) nr[i][j] += m[j]; } for (let i = 0; i < nr.length; i++) nr[i] = nz(nr[i]);
  const pos = [], rp = [], nm = [], I = [], S = [], W = [], put = (v, p, n) => { pos.push(...p); rp.push(v[3], v[4], v[5]); nm.push(...n); const b = Object.entries(v[6]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = b.reduce((a, x) => a + x[1], 0) || 1; for (let j = 0; j < 4; j++) { S.push(b[j] ? +b[j][0] : 0); W.push(b[j] ? b[j][1] / s : 0); } return pos.length / 3 - 1; };
  const id = new Map(), g = i => { if (!id.has(i)) id.set(i, put(V[i], V[i].slice(0, 3), nr[i])); return id.get(i); }; for (const t of O) I.push(g(t[0]), g(t[1]), g(t[2]));
  if (rim) { const D = new Map(); for (const [a, b] of edge) { const d = sub(V[b], V[a]); if (Math.hypot(...d) < 1e-7) continue; const o = nz(cr(nz(d), nz([0, 1, 2].map(j => nr[a][j] + nr[b][j])))); for (const i of [a, b]) { const x = D.get(i) || [0, 0, 0]; D.set(i, [x[0] + o[0], x[1] + o[1], x[2] + o[2]]); } }
    const R = new Map(), M = 4, ring = i => { if (R.has(i)) return R.get(i); const n = nr[i]; let d = nz(D.get(i) || [0, 0, 0]); const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = nz(d.map((x, j) => x - k * n[j])); const L = []; for (let m = 0; m <= M; m++) { const a = Math.PI * m / M, c = Math.cos(a), s = Math.sin(a); L.push(put(V[i], [0, 1, 2].map(j => V[i][j] - n[j] * rim * (1 - c) + d[j] * rim * s), [0, 1, 2].map(j => n[j] * c + d[j] * s))); } R.set(i, L); return L; };
    for (const [a, b] of edge) { if (!D.has(a) || !D.has(b)) continue; const A = ring(a), C = ring(b); for (let m = 0; m < M; m++) I.push(A[m], A[m + 1], C[m], C[m], A[m + 1], C[m + 1]); } }
  const G = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['rp', rp, 3], ['normal', nm, 3], ['skinWeight', W, 4]]) G.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(S), 4)); G.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); return shells[key] = G;
}
/* col/rough/metal: the sheet. trim+tw: raised border and its width. line: engraved line inside the border.
   bump: relief in metres (GLSL). ao: 0..1 darkening for overlaps (GLSL). mark: signed distance of an inlay, below 0 is inlaid in the trim colour (GLSL). glow+gf: light and where (GLSL, 0..1). */
export const plate = ({ f, off = .02, puff = '0.', bump = '0.', ao = '1.', lip, mark, it = 6, col = '#a9b1bc', rough = .34, metal = 1, trim, tw = .012, line, tr = .26, glow, gk = 1.1, gf = '0.', cloth, rim = cloth ? .0025 : .0036, lv, from = 'base', re, low, name = 'plate', side = 2 }) => async h => {
  const sex = h.sex, B = await body(sex, it, from, re), src = B.src, G = shell([sex, it, from, re, f, off, puff, rim, lv, low].join('|'), B, f, off, puff, rim, lv, low);
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, side }); m.shadowSide = 2; m.userData = { env: cloth ? .8 : 1.1 };
  const u = { tC: { value: new THREE.Color(trim || col) }, gC: { value: new THREE.Color(glow || '#000') } }, t = tw.toFixed(4), bumped = trim || bump !== '0.' || mark;
  const field = `varying vec3 vR;uniform vec3 tC,gC;float gTr=0.,gAo=1.;
  float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
  float F_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;return ${f};}
  float M_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;return ${mark || '1.'};}
  float G_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;return ${gf};}
  float L_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;return ${lip || '0.'};}
  float A_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;return ${ao};}
  float B_(vec3 p){float x=abs(p.x),y=p.y,z=p.z,sx=p.x;float f=F_(p),r=0.;
    ${trim ? `r+=.0032*(1.-smoothstep(${t}-.003,${t}+.0005,f));` : ''}${line ? `r-=.0016*(1.-smoothstep(.0004,.0016,abs(f-${t}-.0075)));` : ''}${mark ? 'r+=.0028*(1.-smoothstep(-.0025,.0005,M_(p)));' : ''}return r+(${bump});}`;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rp;varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + field)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{float w=length(fwidth(vR))*.5+.0004;float f=F_(vR);${trim ? `gTr=1.-smoothstep(${t}-w,${t}+w,f);` : ''}${mark ? 'gTr=max(gTr,1.-smoothstep(-w,w,M_(vR)));' : ''}${lip ? `gTr=max(gTr,smoothstep(.80-w*12.,.80+w*12.,L_(vR))*(1.-smoothstep(.97,1.,L_(vR))));` : ''}gAo=clamp(A_(vR),0.,1.);${trim ? `gAo*=1.-.45*(1.-gTr)*(1.-smoothstep(${t},${t}+.006,f));` : ''}${line ? `gAo*=1.-.5*(1.-smoothstep(.0002,.0012+w,abs(f-${t}-.0075)));` : ''}
      diffuseColor.rgb=mix(diffuseColor.rgb,tC,gTr)*gAo;if(!gl_FrontFacing)diffuseColor.rgb*=.3;}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${tr.toFixed(2)},gTr);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,1.,gTr);')
      .replace('#include <normal_fragment_maps>', bumped ? `#include <normal_fragment_maps>
      {vec3 P=-vViewPosition,dx=dFdx(P),dy=dFdy(P),ux=dFdx(vR),uy=dFdy(vR);float e=clamp(length(abs(ux)+abs(uy))*.45,.0004,.003);
       vec3 g=vec3(B_(vR+vec3(e,0,0))-B_(vR-vec3(e,0,0)),B_(vR+vec3(0,e,0))-B_(vR-vec3(0,e,0)),B_(vR+vec3(0,0,e))-B_(vR-vec3(0,0,e)))/(2.*e);
       vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*(dot(g,ux)*r1+dot(g,uy)*r2);float gl=length(gr),cp=1.1*abs(dt);if(gl>cp)gr*=cp/gl;if(abs(dt)>1e-12)normal=normalize(abs(dt)*normal-gr);}` : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', glow ? `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gC*clamp(G_(vR),0.,1.)*${gk.toFixed(2)};` : '#include <emissivemap_fragment>'); };
  const key = [f, bump, ao, lip, mark, gf, tw, line, tr, gk, !!trim, !!glow].join('|'); m.customProgramCacheKey = () => key;
  const mesh = new THREE.SkinnedMesh(G, m); mesh.name = name; mesh.bind(new THREE.Skeleton(src.skeleton.bones.map(b => h.bones[b.name]), src.skeleton.boneInverses), src.bindMatrix); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; h.root.add(mesh); mesh.matrixWorld.identity();
};
