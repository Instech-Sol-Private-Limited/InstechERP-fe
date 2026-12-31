/* Photo -> face data. Everything happens in this browser: the photo is never sent anywhere, and only a small
   painted face patch, its measurements and colours are kept. */
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const EYES = [[33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]];
const SKIN = [50, 280, 101, 330, 36, 266, 151, 9, 108, 337, 205, 425];
let det;
export async function loadDetector(kit) {
  return det ||= (async () => { const V = await import(kit + 'vision_bundle.js'); let wasm = kit + 'vision_wasm_internal.wasm', model = { modelAssetPath: kit + 'face.task' };
    if (globalThis.PACKED) { const { unpack } = await import('./engine.js'), [w, m] = await Promise.all([unpack(wasm + '.txt'), unpack(kit + 'face.task.txt')]); wasm = URL.createObjectURL(new Blob([w], { type: 'application/wasm' })); model = { modelAssetBuffer: new Uint8Array(m) }; }
    return V.FaceLandmarker.createFromOptions({ wasmLoaderPath: kit + 'vision_wasm_internal.js', wasmBinaryPath: wasm }, { baseOptions: { ...model, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2 }); })().catch(e => { det = null; throw e; });
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];

function sample(d, W, H, x, y, r) { const R = [[], [], []]; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x + i), Y = Math.round(y + j); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const k = (Y * W + X) * 4; for (let c = 0; c < 3; c++) R[c].push(d[k + c]); } return R[0].length ? R.map(med) : null; }
/* running-sum box blur of one channel, three passes: close to a gaussian */
function blur(a, W, H, r) { let s = a; for (let p = 0; p < 3; p++) for (const [n, m, st, ln] of [[H, W, 1, W], [W, H, W, 1]]) { const o = new Float32Array(s.length); for (let i = 0; i < n; i++) { let q = 0; const b = i * ln; for (let k = -r; k <= r; k++) q += s[b + Math.min(m - 1, Math.max(0, k)) * st]; for (let k = 0; k < m; k++) { o[b + k * st] = q / (2 * r + 1); q += s[b + Math.min(m - 1, k + r + 1) * st] - s[b + Math.max(0, k - r) * st]; } } s = o; } return s; }
/* Kuwahara filter: turns photo grain into calm painted patches but keeps the edges of brows and lips */
function paint(d, W, H, r) { const o = new Uint8ClampedArray(d.length), n = (r + 1) ** 2; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let best = 1e9, R = 0, G = 0, B = 0; for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { let a = 0, b = 0, c = 0, l = 0, l2 = 0; for (let j = 0; j <= r; j++) for (let i = 0; i <= r; i++) { const k = (Math.min(H - 1, Math.max(0, y + j * sy)) * W + Math.min(W - 1, Math.max(0, x + i * sx))) * 4; const u = d[k], v = d[k + 1], w = d[k + 2], q = .3 * u + .6 * v + .1 * w; a += u; b += v; c += w; l += q; l2 += q * q; } const va = l2 / n - (l / n) ** 2; if (va < best) { best = va; R = a / n; G = b / n; B = c / n; } } const k = (y * W + x) * 4; o[k] = R; o[k + 1] = G; o[k + 2] = B; o[k + 3] = d[k + 3]; } return o; }

/* src: image, bitmap or canvas. Returns { face, skin, hairCol, guess, notes } or throws Error with a .code */
export async function readPhoto(src, kit, { style = 1 } = {}) {
  const D = await loadDetector(kit); const w0 = src.naturalWidth || src.width, h0 = src.naturalHeight || src.height; let c = cv(1, 1), g; const fail = (code, m) => Object.assign(new Error(m), { code });
  const draw = (x, y, s, W, H) => { c = cv(W, H); g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, s * W, s * H, 0, 0, W, H); };
  const k0 = Math.max(1, Math.max(w0, h0) / 1280); draw(0, 0, k0, Math.round(w0 / k0), Math.round(h0 / k0));
  let r = D.detect(c).faceLandmarks; if (!r.length) throw fail('none', 'No face found'); if (r.length > 1) { const a = f => Math.abs(f[454].x - f[234].x) * Math.abs(f[152].y - f[10].y); r.sort((p, q) => a(q) - a(p)); if (a(r[1]) > a(r[0]) * .35) throw fail('many', 'More than one face'); }
  // crop on the face, square, 2x the face height, and measure again at a fixed size
  let f = r[0], X = f.map(p => p.x * c.width * k0), Y = f.map(p => p.y * c.height * k0); const fh = Math.hypot(X[152] - X[10], Y[152] - Y[10]); if (fh < 90) throw fail('small', 'The face is too small in the photo');
  const N = 640, side = fh * 2, cx = (X[10] + X[152]) / 2, cy = (Y[10] + Y[152]) / 2 - fh * .06; draw(cx - side / 2, cy - side / 2, side / N, N, N); r = D.detect(c).faceLandmarks; if (!r.length) throw fail('none', 'No face found'); f = r[0].map(p => [p.x * N, p.y * N, p.z * N]);
  const img = g.getImageData(0, 0, N, N), d = img.data, FH = Math.hypot(f[152][0] - f[10][0], f[152][1] - f[10][1]), FW = Math.hypot(f[454][0] - f[234][0], f[454][1] - f[234][1]);
  // straighten: head axes from the eyes and the forehead-chin line
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const P = f.map(p => [p[0], -p[1], -p[2]]); const ax = nrm(nrm(sub(P[263], P[33])).map((v, i) => v + nrm(sub(P[454], P[234]))[i])); let ay = sub(P[10], P[152]); ay = nrm(ay.map((v, i) => v - dot(ay, ax) * ax[i])); const az = cross(ax, ay); const o = P[168];
  const F = P.map(p => { const q = sub(p, o); return [dot(q, ax) / FH, dot(q, ay) / FH, dot(q, az) / FH]; });
  const yaw = Math.asin(Math.max(-1, Math.min(1, -ax[2]))) * 57.3, tilt = Math.atan2(ax[1], ax[0]) * 57.3; if (Math.abs(yaw) > 28) throw fail('side', 'The face is turned too far to the side');
  // colours
  const sk = SKIN.map(i => sample(d, N, N, f[i][0], f[i][1], 7)).filter(Boolean).sort((a, b) => lum(a) - lum(b)).slice(3, -2); const skin = [0, 1, 2].map(i => sk.reduce((s, v) => s + v[i], 0) / sk.length);
  const at = (i, dx, dy) => sample(d, N, N, f[i][0] + dx * FW, f[i][1] + dy * FH, 9), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const top = [at(10, 0, -.13), at(10, -.13, -.12), at(10, .13, -.12), at(10, 0, -.19), at(103, -.02, -.12), at(332, .02, -.12)].filter(Boolean).sort((a, b) => lum(a) - lum(b)); const hair = top.length ? top[Math.min(1, top.length - 1)] : [40, 30, 25]; const chroma = p => { const s = p[0] + p[1] + p[2] + 1; return [p[0] / s, p[1] / s]; };
  const cs = chroma(skin), ch = chroma(hair), bald = Math.hypot(cs[0] - ch[0], cs[1] - ch[1]) < .035 && lum(hair) > lum(skin) * .72; const low = [at(172, -.12, .06), at(397, .12, .06), at(136, -.2, .1), at(365, .2, .1)].filter(Boolean); const long = !bald && low.filter(p => far(p, hair) < 48).length >= 2;
  // even out the light, then paint
  const L = new Float32Array(N * N), M = new Float32Array(N * N); const mk = cv(N, N), mg = mk.getContext('2d'); const poly = (q, G) => { G.beginPath(); q.forEach((p, i) => i ? G.lineTo(p[0], p[1]) : G.moveTo(p[0], p[1])); G.closePath(); };
  mg.fillStyle = '#fff'; poly(OVAL.map(i => f[i]), mg); mg.fill(); const md = mg.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) { M[i] = md[i * 4 + 3] / 255; L[i] = M[i] * (lum([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]) + 1); }
  const rad = Math.round(FW * .11), BL = blur(L, N, N, rad), BM = blur(M, N, N, rad); let mean = 0, mn = 0; for (let i = 0; i < N * N; i++) if (M[i] > .5) { mean += L[i]; mn++; } mean /= mn;
  for (let i = 0; i < N * N; i++) { const k = i * 4, l = BM[i] > .02 ? BL[i] / BM[i] : mean, q = Math.pow(mean / l, .72); let v = [d[k] * q, d[k + 1] * q, d[k + 2] * q]; const y = lum(v); const hi = Math.max(0, y - mean * 1.22) * .75; v = v.map(a => y + (a - y) * 1.08 - hi); if (BM[i] > .02 && M[i] < .5) { const t = Math.min(1, (.5 - Math.min(.5, BM[i])) * 2); v = v.map((a, j) => a * (1 - t) + skin[j] * t); } for (let j = 0; j < 3; j++) d[k + j] = v[j]; }
  const S = 384, sm = cv(S, S), sg = sm.getContext('2d', { willReadFrequently: true }); g.putImageData(img, 0, 0); sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, S, S); const z = S / N;
  const si = sg.getImageData(0, 0, S, S); si.data.set(paint(si.data, S, S, style ? 3 : 1)); sg.putImageData(si, 0, 0);
  // the soldier has eyes of its own: close the photo's eyes with a lash-dark patch
  for (const e of EYES) { const q = e.map(i => f[i].map(v => v * z)); sg.fillStyle = sg.strokeStyle = hex(skin.map(v => v * .28)); poly(q, sg); sg.fill(); sg.lineWidth = 1.6; sg.stroke(); }
  // soft edge
  const am = cv(S, S), ag = am.getContext('2d'); const mx = [0, 1].map(j => OVAL.reduce((s, i) => s + f[i][j], 0) / OVAL.length); ag.filter = `blur(${(FW * .045 * z).toFixed(1)}px)`; ag.fillStyle = '#fff'; poly(OVAL.map(i => [0, 1].map(j => (mx[j] + (f[i][j] - mx[j]) * (j && f[i][1] < mx[1] ? .9 : .88)) * z)), ag); ag.fill();
  const af = ag.getImageData(0, 0, S, S).data, fin = sg.getImageData(0, 0, S, S); if (af[(Math.round(mx[1] * z) * S + Math.round(mx[0] * z)) * 4 + 3] < 200) throw fail('none', 'No face found');
  const mask = cv(S, S), mq = mask.getContext('2d'), mi = mq.createImageData(S, S); for (let i = 0; i < S * S; i++) { mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = af[i * 4 + 3]; mi.data[i * 4 + 3] = fin.data[i * 4 + 3] = 255; } mq.putImageData(mi, 0, 0); sg.putImageData(fin, 0, 0);
  // colour and edge mask side by side in one picture
  const both = cv(S * 2, S), bg = both.getContext('2d'); bg.drawImage(sm, 0, 0); bg.drawImage(mask, S, 0);
  const open = Math.hypot(f[13][0] - f[14][0], f[13][1] - f[14][1]) / FH; const notes = []; if (open > .025) notes.push('smile'); if (Math.abs(yaw) > 14) notes.push('turned'); if (mean < 62) notes.push('dark');
  const ring = [0, 1, 2].map(i => sk.reduce((s, v) => s + v[i], 0) / sk.length);
  return { face: { v: 1, p: F.map(q => q.map(v => Math.round(v * 1e4))), uv: f.map(q => [Math.round(q[0] / N * 1e4), Math.round(q[1] / N * 1e4)]), tex: both.toDataURL('image/webp', .9), skin: hex(ring) }, hairCol: hex(hair), guess: { hair: bald ? 'none' : long ? 'long' : 'short' }, notes, yaw, tilt };
}
