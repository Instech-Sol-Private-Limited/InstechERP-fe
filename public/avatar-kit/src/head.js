/* Fits the pack head to a face read by photo.js: moves the bones of the face to the person's proportions and
   lays the painted patch on it. Works on rest-pose coordinates, so posing and animation stay as they are. */
import { TEMPLATE } from './face-template.js';
// a spread of landmarks is enough for a smooth warp
const USE = [10, 338, 332, 251, 454, 361, 397, 379, 152, 150, 172, 132, 234, 21, 103, 109, 151, 9, 168, 6, 195, 4, 1, 2, 94, 98, 327, 48, 278, 49, 279, 45, 275, 129, 358, 164, 0, 17, 18, 200, 199, 61, 291, 40, 270, 91, 321, 37, 267, 84, 314, 13, 14, 78, 308, 33, 133, 159, 145, 160, 158, 144, 153, 263, 362, 386, 374, 387, 385, 373, 380, 70, 63, 105, 66, 107, 300, 293, 334, 296, 336, 50, 280, 101, 330, 36, 266, 205, 425, 187, 411, 123, 352, 147, 376, 207, 427, 210, 430, 32, 262, 118, 347, 116, 345, 69, 299, 54, 284, 111, 340, 188, 412];
/* radial basis functions with an affine part; phi(r)=r is the 3D thin plate */
function rbf(P, V, reg) {
  const n = P.length, N = n + 4, q = V[0].length, A = Array.from({ length: N }, () => new Float64Array(N + q));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]); A[i][i] -= reg; [1, ...P[i]].forEach((v, k) => { A[i][n + k] = A[n + k][i] = v; }); for (let k = 0; k < q; k++) A[i][N + k] = V[i][k]; }
  for (let i = 0; i < N; i++) { let m = i; for (let r = i + 1; r < N; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; const d = A[i][i] || 1e-12; for (let r = i + 1; r < N; r++) { const f = A[r][i] / d; if (f) for (let k = i; k < N + q; k++) A[r][k] -= f * A[i][k]; } }
  const W = Array.from({ length: N }, () => new Float64Array(q)); for (let i = N - 1; i >= 0; i--) for (let k = 0; k < q; k++) { let s = A[i][N + k]; for (let j = i + 1; j < N; j++) s -= A[i][j] * W[j][k]; W[i][k] = s / (A[i][i] || 1e-12); }
  return (x, y, z) => { const o = new Array(q).fill(0); for (let i = 0; i < n; i++) { const r = Math.hypot(x - P[i][0], y - P[i][1], z - P[i][2]); for (let k = 0; k < q; k++) o[k] += r * W[i][k]; } for (let k = 0; k < q; k++) o[k] += W[n][k] + x * W[n + 1][k] + y * W[n + 2][k] + z * W[n + 3][k]; return o; };
}
const EX = .74; // the studio light is brighter than a photo's
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function fit(face, sex, { like = .85 } = {}) {
  const T = TEMPLATE[sex], ids = USE.filter(i => T[i]), H = ids.map(i => T[i].map(v => v / 1e4)), F = ids.map(i => face.p[i].map(v => v / 1e4));
  // same size and place as the pack head: least squares over all points
  const mean = A => [0, 1, 2].map(k => A.reduce((s, p) => s + p[k], 0) / A.length), mh = mean(H), mf = mean(F); let a = 0, b = 0; for (let i = 0; i < H.length; i++) for (let k = 0; k < 2; k++) { a += (H[i][k] - mh[k]) * (F[i][k] - mf[k]); b += (F[i][k] - mf[k]) ** 2; } const s = a / b;
  const D = H.map((h, i) => { const d = [0, 1, 2].map(k => (s * (F[i][k] - mf[k]) + mh[k] - h[k]) * (k === 2 ? like * .55 : like)); const l = Math.hypot(...d), m = .016; return l > m ? d.map(v => v * m / l) : d; });
  const move = rbf(H, D, .012), uv = rbf(H, ids.map(i => face.uv[i].map(v => v / 1e4)), .0004); const cx = 0, near = (x, y, z) => { let m = 9; for (const h of H) { const r = Math.hypot(x - h[0], y - h[1], z - h[2]); if (r < m) m = r; } return 1 - sm(.012, .075, m); };
  return { move: (x, y, z) => { const w = near(x, y, z); return w ? move(x, y, z).map(v => v * w) : [0, 0, 0]; }, uv, eye: k => { const [o, i, u, d] = k > 0 ? [263, 362, 386, 374] : [33, 133, 159, 145]; const g = j => face.p[j].map(v => v / 1e4 * s), t = j => T[j].map(v => v / 1e4), w = (f, p, q) => Math.hypot(f(p)[0] - f(q)[0], f(p)[1] - f(q)[1]); return Math.max(.88, Math.min(1.12, 1 + (w(g, o, i) / w(t, o, i) - 1) * like)); } };
}
/* plain spectacles, placed on the person's own eyes: a child of the figure that follows the head bone */
function glasses(hero, THREE, eyeAt, col) {
  const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .25 }), L = new THREE.MeshStandardMaterial({ color: '#dfeaf2', roughness: .05, transparent: true, opacity: .13, depthWrite: false }); M.userData = { env: 1 }; L.userData = { env: 1.4 };
  const e = eyeAt(1), w = .0245, h = .0185, z = e[2] + .021, y = e[1] - .002, x0 = Math.max(.030, e[0]);
  const curve = (P, closed) => new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), closed), tube = (P, r, closed, n = 40) => { const m = new THREE.Mesh(new THREE.TubeGeometry(curve(P, closed), n, r, 7, closed), M); m.castShadow = true; g.add(m); };
  for (const s of [-1, 1]) {
    const ring = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * Math.PI, c = Math.cos(a), d = Math.sin(a), q = v => Math.sign(v) * Math.abs(v) ** .72, dx = q(c) * w; ring.push([s * (x0 + dx), y + q(d) * h, z - Math.max(0, dx) * .28]); }
    tube(ring, .0017, true, 48); const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1]))), lens = new THREE.Mesh(new THREE.ShapeGeometry(sh), L); lens.position.z = z - .003; g.add(lens);
    tube([[s * (x0 + w), y + .005, z - .007], [s * (x0 + w + .012), y + .006, z - .022], [s * .083, y + .004, z - .075], [s * .084, y - .004, z - .098]], .0015, false);
  }
  tube([[-(x0 - w), y + .004, z], [0, y + .008, z + .003], [x0 - w, y + .004, z]], .0016, false, 12);
  // rest pose of the head -> where the head is now
  const head = hero.headMesh, i = head.skeleton.bones.findIndex(b => b.name === 'Head'); g.updateMatrixWorld(true); const K = hero.raw.Head.clone().multiply(head.skeleton.boneInverses[i]);
  g.traverse(o => { if (o.isMesh) { o.matrixWorld.premultiply(K); o.matrixAutoUpdate = false; } }); g.matrixWorld.copy(K); g.matrixAutoUpdate = false; g.name = 'glasses'; hero.root.add(g);
}
export async function applyFace(hero, face, THREE) {
  hero.headMesh = Object.entries(hero.meshes).find(([k]) => /^Head/.test(k))[1];
  const mid = k => { const q = (k > 0 ? [263, 362, 386, 374] : [33, 133, 159, 145]).map(i => TEMPLATE[hero.sex][i].map(v => v / 1e4)); return [0, 1, 2].map(j => q.reduce((s, p) => s + p[j], 0) / 4); };
  if (!face.p) { if (face.glasses) glasses(hero, THREE, mid, face.glasses); return; }
  const f = fit(face, hero.sex, face.like == null ? {} : { like: face.like }); 
  const warp = (m, fn) => { const G = m.geometry.clone(), p = G.attributes.position.clone(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 1.4) continue; const d = fn(x, y, z); p.setXYZ(i, x + d[0], y + d[1], z + d[2]); } G.setAttribute('position', p); m.geometry = G; return G; };
  let head; hero.root.traverse(m => { if (!m.isSkinnedMesh) return; const mt = [].concat(m.material)[0].name; if (/^Head/.test(m.name) || Object.entries(hero.meshes).some(([k, v]) => v === m && /^Head/.test(k))) head = m; });
  // eyes stay round: each one moves and grows as a whole
  const E = hero.meshes.Eyes; if (E) { const T = TEMPLATE[hero.sex], c = {}; for (const k of [-1, 1]) { const q = (k > 0 ? [263, 362, 386, 374] : [33, 133, 159, 145]).map(i => T[i].map(v => v / 1e4)), o = [0, 1, 2].map(j => q.reduce((s, p) => s + p[j], 0) / 4); c[k] = { o, d: f.move(...o), s: f.eye(k) }; } warp(E, (x, y, z) => { const e = c[x > 0 ? 1 : -1]; return [x, y, z].map((v, j) => e.d[j] + (v - e.o[j]) * (e.s - 1) * (j === 2 ? .3 : 1)); }); }
  if (face.glasses) glasses(hero, THREE, k => { const o = mid(k), d = f.move(...o); return o.map((v, j) => v + d[j]); }, face.glasses);
  const skip = new Set([E, head]); hero.root.traverse(m => { if (!m.isSkinnedMesh || skip.has(m)) return; const G = m.geometry; G.computeBoundingBox(); if (G.boundingBox.max.y < 1.62) return; const brow = m === hero.meshes.Eyebrows; if (brow) { m.visible = false; return; } warp(m, f.move); });
  const rest = Float32Array.from(head.geometry.attributes.position.array), n = rest.length / 3, G = warp(head, f.move); // uv from the untouched rest shape
  const u = new Float32Array(n * 2), k = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], q = f.uv(x, y, z); u[i * 2] = q[0]; u[i * 2 + 1] = q[1]; k[i] = sm(.012, .045, z); }
  G.setAttribute('fuv', new THREE.BufferAttribute(u, 2)); G.setAttribute('fk', new THREE.BufferAttribute(k, 1)); smoothNormals(G);
  // paint
  const img = new Image(); img.src = face.tex; await img.decode(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const M = [].concat(head.material)[0], base = M.onBeforeCompile, want = new THREE.Color(face.skin).multiplyScalar(EX), have = average(M.map, G, rest, THREE); const tint = M.userData.u.tint; tint.value.setRGB(want.r / have[0], want.g / have[1], want.b / have[2]); const uT = { value: t }, uS = { value: want }; hero.skinTint = tint.value;
  M.onBeforeCompile = function (s, r) { base.call(this, s, r); s.uniforms.fT = uT; s.uniforms.fS = uS; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fuv;attribute float fk;varying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=vec3(fuv,fk);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D fT;uniform vec3 fS;varying vec3 vF;').replace('#include <roughnessmap_fragment>', `{vec2 q=clamp(vF.xy,.002,.998);float a=texture2D(fT,vec2(.5+q.x*.5,q.y)).r*vF.z;vec3 c=texture2D(fT,vec2(q.x*.5,q.y)).rgb*${EX.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,c,smoothstep(.04,.96,a));}
      #include <roughnessmap_fragment>`); };
  const key = M.customProgramCacheKey; M.customProgramCacheKey = function () { return key.call(this) + 'face'; }; M.needsUpdate = true;
  if (M.normalScale) M.normalScale.multiplyScalar(.6);
}
function smoothNormals(G) { const p = G.attributes.position, ix = G.index.array, id = new Map(), w = new Int32Array(p.count); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join(); if (!id.has(k)) id.set(k, id.size); w[i] = id.get(k); } const N = new Float64Array(id.size * 3); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], q = j => [p.getX(j), p.getY(j), p.getZ(j)], A = q(a), B = q(b), C = q(c), u = B.map((v, j) => v - A[j]), v = C.map((x, j) => x - A[j]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const j of [a, b, c]) for (let k = 0; k < 3; k++) N[w[j] * 3 + k] += m[k]; } const n = G.attributes.normal.clone(); for (let i = 0; i < p.count; i++) { const o = w[i] * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; n.setXYZ(i, N[o] / l, N[o + 1] / l, N[o + 2] / l); } G.setAttribute('normal', n); }
/* mean colour of the pack's own paint on the cheeks and forehead (linear) */
function average(map, G, rest, THREE) { const im = map.image, S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, uv = G.attributes.uv, a = [0, 0, 0]; let n = 0; const C = new THREE.Color(); for (let i = 0; i < uv.count; i++) { const x = Math.abs(rest[i * 3]), z = rest[i * 3 + 2]; if (z < .03 || x > .07 || rest[i * 3 + 1] < 1.56 || x < .02) continue; let U = uv.getX(i) % 1, W = uv.getY(i) % 1; if (U < 0) U++; if (W < 0) W++; if (map.flipY) W = 1 - W; const k = (Math.min(S - 1, W * S | 0) * S + Math.min(S - 1, U * S | 0)) * 4; C.setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, THREE.SRGBColorSpace); a[0] += C.r; a[1] += C.g; a[2] += C.b; n++; } return n ? a.map(v => Math.max(.02, v / n)) : [.4, .25, .16]; }
