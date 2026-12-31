/* Movement for one posed soldier: breathing, a small shift of weight, a look towards a point, the salute.
   Nothing here is an animation clip. The pose from soldiers.js stays the reference; small rotations are added to it, then arms and legs
   are solved again so that the feet stay on the ground and a planted sword stays exactly where it is. */
import { THREE } from './src/engine.js';
import { reach, setWorldQuat } from './src/hero.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), at = o => V().setFromMatrixPosition(o.matrixWorld);
const DEG = Math.PI / 180, wave = (t, period, phase = 0) => Math.sin(t * 2 * Math.PI / period + phase);
export const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };

export function createMotion(hero) {
  const { root, bones } = hero, size = root.scale.x, facing = root.quaternion.clone(), rest = {};
  // the reference pose, in the frame the bones are solved in (before the figure is set on the ground)
  hero.solve(); const ground = hero.lift.elements[13], put = m => V().setFromMatrixPosition(m).setY(m.elements[13] - ground), turnOf = m => Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m));
  for (const k in bones) rest[k] = { p: put(hero.raw[k]), q: turnOf(hero.raw[k]) };
  // for each bone: the frame that turns "about an axis of the figure" into the bone's own rotation
  const frame = {}; for (const k in bones) { const up = bones[k].parent, q = rest[up.name]?.q ?? turnOf(up.matrixWorld); frame[k] = q.clone().invert().multiply(facing); }
  const e = new THREE.Euler(), r = Q(), f = Q();
  const spin = (k, x, y, z) => { const b = bones[k]; if (!b) return; e.set(x, y, z, 'YXZ'); r.setFromEuler(e); f.copy(frame[k]); r.premultiply(f).multiply(f.invert()); b.quaternion.premultiply(r); };
  const pelvisUp = bones.pelvis.parent, toPelvis = new THREE.Matrix4().copy(pelvisUp.matrixWorld).invert();

  const limb = (a, b, c, reachMax) => { const A = rest[a].p, B = rest[b].p, C = rest[c].p, d = C.clone().sub(A).normalize(), pole = B.clone().sub(A); pole.addScaledVector(d, -pole.dot(d)); return { U: bones[a], L: bones[b], E: bones[c], p: C.clone(), q: rest[c].q.clone(), pole: pole.normalize(), max: reachMax }; };
  const legs = ['l', 'r'].map(s => limb('thigh_' + s, 'calf_' + s, 'foot_' + s, .9995)), arms = {};
  for (const s of ['l', 'r']) { arms[s] = limb('upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, .9995); arms[s].from = hero.spec.pose.ik?.find(k => k.side === s)?.from; arms[s].bone = 'hand_' + s; }

  /* ---- the salute: the right fist comes to the heart. A sword comes along, hilt to the chest and point down; both hands raise the great sword. */
  const dir = (x, y, z) => V(x, y, z).applyQuaternion(facing).normalize(), move = (x, y, z) => V(x, y, z).multiplyScalar(size).applyQuaternion(facing);
  const sword = root.children.find(o => o.userData.bone === 'hand_r' && o.name === 'sword'), shield = root.children.find(o => o.name === 'shield');
  const grip = s => { const h = rest['hand_' + s].q; const F = rest['middle_01_' + s].p.clone().sub(rest['hand_' + s].p).normalize(), K = rest['index_01_' + s].p.clone().sub(rest['pinky_01_' + s].p); K.addScaledVector(F, -K.dot(F)).normalize(); return { h, F, K }; };
  const aim = (s, fingers, thumb) => { const { h, F, K } = grip(s), T = thumb.clone().addScaledVector(fingers, -thumb.dot(fingers)).normalize(), m = (a, b) => new THREE.Matrix4().makeBasis(a, b, V().crossVectors(a, b)); return Q().setFromRotationMatrix(m(fingers, T).multiply(m(F, K).transpose())).multiply(h); };
  const both = sword && !hero.spec.pose.ik?.find(k => k.side === 'l')?.from, goal = {}, heart = rest.spine_03.p.clone();
  if (both) { const up = move(0, .15, -.035); for (const s of ['l', 'r']) goal[s] = { p: arms[s].p.clone().add(up), q: arms[s].q, pole: arms[s].pole }; }
  else {
    goal.r = { p: heart.clone().add(sword ? move(-.115, .035, .305) : move(-.13, .045, .24)), q: aim('r', sword ? dir(.80, .06, .30) : dir(.93, .20, -.10), dir(-.10, 1, .12)), pole: dir(-.85, -.55, .10) };
    if (shield) goal.l = { p: arms.l.p.clone().add(move(.10, -.035, -.10)), q: aim('l', dir(-.72, .05, .55), dir(0, 1, 0)), pole: arms.l.pole };
  }
  const reachArm = (a, s) => {
    const T = a.p.clone(), q = a.q.clone(), pole = a.pole.clone(), g = goal[a.bone.slice(-1)];
    if (a.from) T.add(at(bones[a.from])).sub(rest[a.from].p);
    if (g && s > 0) { const lift = V().copy(g.p); T.lerp(lift, s); if (!both) T.add(move(0, 0, .05 * Math.sin(Math.PI * s))); q.slerp(g.q, s); pole.lerp(g.pole, s).normalize(); }
    reach(a.U, a.L, a.E, T, pole, a.max); setWorldQuat(a.E, q);
  };

  /* s: { t seconds, idle 0..1, look: {yaw, pitch} radians for the head relative to the pose, salute 0..1 } */
  const live = { breath: 0, bend: null, limbs: null };
  return {
    hero, sword, shield,
    apply({ t, idle, look, salute }) {
      const b = wave(t, 4.4) * .85 + wave(t, 2.2, .6) * .15, w = (wave(t, 11) + .45 * wave(t, 7.3, 1.1)) * idle, breath = b * idle;
      live.breath = .011 * breath;
      live.bend = () => {
        // weight: a few millimetres to one side, that hip settles, the spine answers
        const d = move(.0075 * w, -.0016 - .0014 * Math.abs(w) - .004 * salute, .002 * wave(t, 9.1, 2) * idle), m = toPelvis.elements;
        bones.pelvis.position.add(V(m[0] * d.x + m[4] * d.y + m[8] * d.z, m[1] * d.x + m[5] * d.y + m[9] * d.z, m[2] * d.x + m[6] * d.y + m[10] * d.z));
        spin('pelvis', 0, .4 * DEG * w, -.5 * DEG * w); spin('spine_01', 0, 0, .55 * DEG * w); spin('spine_02', -.35 * DEG * breath, 0, 0);
        spin('spine_03', (-.55 * breath - 2.2 * salute) * DEG, -.3 * DEG * w, 0);
        spin('clavicle_l', 0, 0, .8 * DEG * breath); spin('clavicle_r', 0, 0, -.8 * DEG * breath);
        const nod = (.7 * breath + 9 * salute) * DEG + .4 * DEG * wave(t, 8.3, .7) * idle, k = 1 - .8 * salute;
        spin('neck_01', nod * .4 + look.pitch * .4 * k, look.yaw * .42 * k, 0); spin('Head', nod * .6 + look.pitch * .6 * k, look.yaw * .58 * k + .5 * DEG * wave(t, 12.7) * idle, -.03 * look.yaw * k);
      };
      live.limbs = () => { for (const l of legs) { reach(l.U, l.L, l.E, l.p, l.pole, l.max); setWorldQuat(l.E, l.q); } for (const s in arms) reachArm(arms[s], salute); };
      hero.solve(live);
    },
  };
}

/* blinking: which vertices of the head are upper lid, and how far each one travels to close the eye. Found from the shape of the
   opening (where the eyeball shows), so it also fits a head that was reshaped from a photo. */
export function findLids(eyes, skins) {
  const E = eyes.geometry.attributes.position, box = new THREE.Box3(), v = V(); for (let i = 0; i < E.count; i++) if (E.getX(i) > 0) box.expandByPoint(v.fromBufferAttribute(E, i));
  if (box.isEmpty()) return null; const c = box.getCenter(V()), R = box.getSize(V()).x / 2; if (!(R > .005 && R < .04)) return null;
  // front surface of the head around the left eye, on a small grid
  const n = 48, s = 2.6 * R / n, X = i => c.x - 1.3 * R + (i + .5) * s, Y = j => c.y - 1.3 * R + (j + .5) * s, top = new Float32Array(n * n).fill(-1);
  const head = skins[0].geometry, P = head.attributes.position, ix = head.index?.array, tri = [V(), V(), V()];
  for (let i = 0; i < (ix ? ix.length : P.count); i += 3) {
    for (let k = 0; k < 3; k++) tri[k].fromBufferAttribute(P, ix ? ix[i + k] : i + k); const [A, B, C] = tri; if (A.z < c.z || Math.min(A.distanceTo(c), B.distanceTo(c), C.distanceTo(c)) > 2.4 * R) continue;
    const D = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); if (Math.abs(D) < 1e-12) continue; const lo = (f, o) => Math.max(0, Math.floor((Math.min(A[f], B[f], C[f]) - o) / s)), hi = (f, o) => Math.min(n - 1, Math.ceil((Math.max(A[f], B[f], C[f]) - o) / s)), ox = X(0), oy = Y(0);
    for (let j = lo('y', oy); j <= hi('y', oy); j++) for (let q = lo('x', ox); q <= hi('x', ox); q++) { const x = X(q), y = Y(j), u = ((x - A.x) * (C.y - A.y) - (C.x - A.x) * (y - A.y)) / D, w = ((B.x - A.x) * (y - A.y) - (x - A.x) * (B.y - A.y)) / D; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; const z = A.z + u * (B.z - A.z) + w * (C.z - A.z); if (z > top[j * n + q]) top[j * n + q] = z; }
  }
  const lid = []; for (let q = 0; q < n; q++) { let a = null, b = null; for (let j = 0; j < n; j++) { const x = X(q) - c.x, y = Y(j) - c.y, d = R * R - x * x - y * y; if (d > 0 && top[j * n + q] < c.z + Math.sqrt(d)) { a ??= Y(j) - s / 2; b = Y(j) + s / 2; } } lid.push(a === null ? null : [a, b]); }
  const open = lid.map((l, i) => l && i).filter(i => i !== null && i !== false); if (open.length < 6) return null; const i0 = open[0], i1 = open.at(-1);
  const edge = x => { const q = Math.min(i1, Math.max(i0, (x - X(0)) / s)), a = Math.floor(q), f = q - a, A = lid[a] || lid[i0], B = lid[Math.min(i1, a + 1)] || A; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; };
  const out = skins.map(o => {
    const p = o.geometry.attributes.position, d = new Float32Array(p.count * 3), fade = R * .75;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i), dx = Math.abs(x - c.x); if (z < c.z - .35 * R || dx > 1.5 * R || y < c.y - R || y > c.y + 2 * R) continue;
      const [a, b] = edge(x), mid = (a + b) / 2; if (y <= mid) continue; const side = Math.min(1, Math.max(0, (Math.max(X(i0) - x, x - X(i1)) + .1 * R) / (.35 * R))), w = (y < b ? Math.min(1, (y - mid) / Math.max(1e-6, (b - mid) * .7)) : 1 - smooth((y - b - .1 * R) / fade)) * (1 - side); if (w <= 0) continue;
      const ny = y + ((a - .0014) - Math.min(y, b)) * w, ex = x - c.x, ey = ny - c.y, r = R * 1.10, need = r * r - ex * ex - ey * ey, nz = need > 0 ? Math.max(z, c.z + Math.sqrt(need)) : z;
      d[i * 3 + 1] = ny - y; d[i * 3 + 2] = nz - z;
    }
    return d;
  });
  return { centre: c, radius: R, lids: out };
}
