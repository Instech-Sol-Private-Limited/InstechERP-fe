import { THREE, load } from './engine.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
const uni = v => ({ value: v });

/* Recolour a pack texture by class (cloth / trouser / leather / metal) while keeping its painted detail. */
function recolour(src, kind, pal) {
  const m = src.clone(); m.userData = { env: 1 };
  if (m.normalMap) m.normalScale = new THREE.Vector2(1, 1).multiplyScalar(kind === 'skin' ? .7 : 1);
  if (kind === 'eyes') { m.roughness = .12; m.userData.env = 1.6; return m; }
  if (kind === 'hair') { m.color.set('#fff'); m.vertexColors = false; m.roughness = .62; }
  if (kind === 'skin') { m.roughness = .95; m.userData.env = .7; }
  const u = { cA: uni(C(pal.a || '#888')), cB: uni(C(pal.b || '#444')), cC: uni(C(pal.c || '#765')), cM: uni(C(pal.m || '#c8ccd2')), mr: uni(pal.mr ?? .32), fem: uni(pal.fem || 0), tint: uni(Array.isArray(pal.tint) ? new THREE.Color(...pal.tint) : C(pal.tint || '#fff')) };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    const body = {
      ranger: `float gr=smoothstep(1.02,1.25,q.g/max(q.r,1e-4));float li=smoothstep(.022,.05,L);
        vec3 leather=cC*pow(clamp(L/.062,.12,2.6),.85);vec3 cl=cA*pow(clamp(L/.17,.3,1.7),.75);vec3 dk=cB*pow(clamp(L/.0125,.25,3.),.5);
        vec3 o=mix(leather,mix(dk,cl,li),gr);`,
      peasant: `float sa=(max(q.r,max(q.g,q.b))-min(q.r,min(q.g,q.b)))/max(q.r,1e-4);float cr=smoothstep(.13,.24,L)*(1.-smoothstep(.62,.8,sa));float oc=smoothstep(mix(.045,.009,fem),mix(.09,.03,fem),L)*(1.-cr);
        vec3 cl=cA*pow(clamp(L/.33,.25,1.9),.9);vec3 lt=cC*pow(clamp(L/mix(.12,.06,fem),.3,1.7),mix(.8,.45,fem));vec3 dk=cB*pow(clamp(L/.016,.25,3.),.55);
        vec3 o=mix(mix(dk,lt,oc),cl,cr);`,
      skin: 'vec3 o=q*tint;', hair: 'vec3 o=cA*pow(clamp(L/.27,.12,2.4),1.15);', plain: 'vec3 o=q*tint;'
    }[kind];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cA,cB,cC,cM,tint;uniform float mr,fem;float gMet=0.;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {vec3 q=diffuseColor.rgb;float L=dot(q,vec3(.2126,.7152,.0722));${body}
        ${/ranger|peasant/.test(kind) ? '#ifdef USE_METALNESSMAP\n gMet=smoothstep(.45,.8,texture2D(metalnessMap,vMetalnessMapUv).b);\n#endif\n o=mix(o,cM*pow(clamp(L/.42,.35,1.6),.7),gMet);' : ''}
        diffuseColor.rgb=o;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mr,gMet);');
  };
  m.customProgramCacheKey = () => 'rc' + kind; return m;
}
/* the pack's neutral face is stern: lift the mouth corners and inner brows by a few millimetres */
function friendly(geo, sex, head) {
  const g = geo.clone(), p = g.attributes.position.clone(), f = sex === 'f', my = f ? 1.584 : 1.627, cx = f ? .021 : .024;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.abs(x), s = Math.sign(x);
    if (head && z > .04) { const w = Math.exp(-(((a - cx) / .011) ** 2 + ((y - my) / .0095) ** 2)), c = Math.exp(-(((a - .036) / .014) ** 2 + ((y - my - .022) / .014) ** 2)); y += w * .0052 + c * .0016; x += s * w * .0028; z += c * .0022 - w * .0012; }
    if (!head) { y += .0019 * Math.exp(-(((a - .012) / .014) ** 2)) + .0012; }
    p.setXYZ(i, x, y, z); }
  g.setAttribute('position', p); return g;
}
/* 'Hair_Tied': the pulled-back hair of the buns file, without its two side buns and with one low knot at the back */
function tieBack(geo) {
  const g = geo.clone(), p = g.attributes.position.clone(), a = g.index.array, id = Array.from({ length: p.count }, (_, i) => i), at = new Map(); const f = x => { while (id[x] !== x) x = id[x] = id[id[x]]; return x; };
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 5e3)).join(); if (at.has(k)) id[i] = at.get(k); else at.set(k, i); }
  for (let i = 0; i < a.length; i += 3) { id[f(a[i])] = f(a[i + 1]); id[f(a[i + 1])] = f(a[i + 2]); }
  const lo = {}; for (let i = 0; i < p.count; i++) { const r = f(i); (lo[r] ||= [9, -9]); lo[r][0] = Math.min(lo[r][0], p.getX(i)); lo[r][1] = Math.max(lo[r][1], p.getX(i)); }
  const right = r => lo[r][1] < -.05, left = r => lo[r][0] > .05 && lo[r][1] > .12; const o = []; for (let i = 0; i < a.length; i += 3) if (!right(f(a[i]))) o.push(a[i], a[i + 1], a[i + 2]);
  for (let i = 0; i < p.count; i++) if (left(f(i))) { const x = p.getX(i) - .1025, y = p.getY(i) - 1.7095, z = p.getZ(i) + .085; p.setXYZ(i, z * .72, 1.655 + y * .8, -.128 - x * .72); }
  g.setAttribute('position', p); g.setIndex(o); g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
}
const kindOf = n => /Ranger/.test(n) ? 'ranger' : /Peasant/.test(n) ? 'peasant' : /Eyes/.test(n) ? 'eyes' : /Hair/.test(n) ? 'hair' : 'skin';

let anims; const clips = async () => { if (!anims) { const [a, b] = await Promise.all(['UAL1', 'UAL2'].map(n => load(`/assets/anim/${n}.glb`))); anims = {}; for (const c of [...a.animations, ...b.animations]) anims[c.name] = c; } return anims; };
const UP = /spine|neck|Head|clavicle|arm|hand|thumb|index|middle|ring|pinky/i;

const wp = o => V().setFromMatrixPosition(o.matrixWorld);
const quat = () => new THREE.Quaternion();
const fromTo = (a, b) => quat().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
/* rotate a bone by a world-space quaternion, or give it a world-space orientation */
export const setWorldQuat = (b, w) => { b.quaternion.copy(b.parent.getWorldQuaternion(quat()).invert().multiply(w)); b.updateMatrixWorld(true); };
const turn = (b, q) => setWorldQuat(b, b.getWorldQuaternion(quat()).premultiply(q));

/* Two-bone reach: upper bone U, lower bone L and end bone H so that H lands on world point T, the joint bending towards `pole`. */
export function reach(U, L, H, T, pole, max = .995) {
  const u = wp(U), a = wp(L).distanceTo(u), b = wp(H).distanceTo(wp(L)); const d = V().subVectors(T, u); const D = Math.min(d.length(), (a + b) * max); d.normalize();
  const pl = pole.clone(); pl.addScaledVector(d, -pl.dot(d)).normalize(); const ca = (a * a + D * D - b * b) / (2 * a * D), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  const E = u.clone().addScaledVector(d, a * ca).addScaledVector(pl, a * sa);
  turn(U, fromTo(wp(L).sub(u), E.clone().sub(u))); turn(L, fromTo(wp(H).sub(wp(L)), u.clone().addScaledVector(d, D).sub(wp(L))));
}
/* Turn a hand so that its knuckles point along f and its thumb side faces th (both world space). */
export function aimHand(bones, side, f, th) {
  const s = '_' + side, H = bones['hand' + s];
  const F = wp(bones['middle_01' + s]).sub(wp(H)).normalize(), K = () => wp(bones['index_01' + s]).sub(wp(bones['pinky_01' + s])).normalize();
  turn(H, fromTo(F, f)); const kk = K(); kk.addScaledVector(f, -kk.dot(f)).normalize(); th.addScaledVector(f, -th.dot(f)).normalize();
  turn(H, quat().setFromAxisAngle(f, Math.atan2(V().crossVectors(kk, th).dot(f), kk.dot(th))));
}
/* Arm IK from a pose spec. k={side,at:[x,y,z] root space (relative to 'from' bone if given),pole:[..],fingers:[..],thumb:[..]} */
function ik(root, bones, k) {
  const s = '_' + k.side, dir = a => V(...a).applyQuaternion(root.quaternion).normalize();
  const T = k.from ? wp(bones[k.from]).add(V(...k.at).multiplyScalar(root.scale.x).applyQuaternion(root.quaternion)) : root.localToWorld(V(...k.at));
  reach(bones['upperarm' + s], bones['lowerarm' + s], bones['hand' + s], T, dir(k.pole));
  if (k.fingers) aimHand(bones, k.side, dir(k.fingers), dir(k.thumb));
}

/* Returns {root, bones, raw, meshes, sex, solve}. solve(live) recomputes every bone matrix, so a live stage can move the figure.
   spec: {sex, parts:[{from:'ranger'|'villager', re, pal, mirror}], hair:[file], skin, hairCol, pose:{low,lt,up,ut,left,right}, build:{…}, size} */
export async function buildHero(spec) {
  const pause = spec.pause || (() => {}); // a live page passes a function here that lets the browser breathe between heavy steps
  const A = await clips(), root = new THREE.Group(), base = await load(`/assets/char/ranger_${spec.sex}.glb`);
  // skeleton
  const bones = {}; const order = []; const src = base.scene; src.updateMatrixWorld(true); const srcBones = new Set(); src.traverse(o => { if (o.isSkinnedMesh) o.skeleton.bones.forEach(b => srcBones.add(b)); });
  const top = [...srcBones].find(b => !srcBones.has(b.parent)); let chain = top.parent; const holder = new THREE.Group(); holder.matrixAutoUpdate = true;
  const cp = (b, p) => { const n = new THREE.Bone(); n.name = b.name; n.position.copy(b.position); n.quaternion.copy(b.quaternion); n.scale.copy(b.scale); p.add(n); bones[b.name] = n; order.push(n); for (const c of b.children) if (srcBones.has(c)) cp(c, n); };
  chain.matrixWorld.decompose(holder.position, holder.quaternion, holder.scale); root.add(holder); cp(top, holder);
  // pose: keyframes sampled from the pack's own animation clips
  const apply = (name, t, filt) => { const c = A[name]; if (!c) throw new Error('no clip ' + name); const tt = t * c.duration; for (const k of c.tracks) { const i = k.name.lastIndexOf('.'), b = k.name.slice(0, i), pr = k.name.slice(i + 1); const bn = bones[b]; if (!bn || !filt(b) || pr === 'scale') continue; if (pr === 'position' && b !== 'pelvis') continue; const v = k.createInterpolant().evaluate(tt); if (pr === 'quaternion') bn.quaternion.fromArray(v).normalize(); else bn.position.fromArray(v); } };
  const p = spec.pose; apply(p.low, p.lt ?? 0, () => true); if (p.up) apply(p.up, p.ut ?? 0, b => UP.test(b));
  for (const [side, re] of [['left', /_l$/], ['right', /_r$/]]) if (p[side]) apply(p[side][0], p[side][1], b => re.test(b) && /clavicle|arm|hand|thumb|index|middle|ring|pinky/.test(b));
  for (const [b, e] of Object.entries(p.rot || {})) bones[b].quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e.map(x => x * Math.PI / 180))));
  if (p.mix) { const [nm, t, w] = p.mix, q0 = {}; for (const b in bones) q0[b] = bones[b].quaternion.clone(); apply(nm, t, b => !UP.test(b) && b !== 'pelvis' && b !== 'root'); for (const b in bones) bones[b].quaternion.copy(q0[b].slerp(bones[b].quaternion, w)); }
  // build
  const g = { sh: 1, hip: 1, chest: 1, waist: 1, arm: 1, fore: 1, thigh: 1, calf: 1, neck: 1, head: 1, hand: 1, foot: 1, leg: 1, ...spec.build };
  for (const s of 'lr') { bones['upperarm_' + s].position.multiplyScalar(g.sh); bones['thigh_' + s].position.x *= g.hip; bones['calf_' + s].position.multiplyScalar(g.leg); bones['foot_' + s].position.multiplyScalar(g.leg); }
  root.rotation.y = (spec.yaw || 0) * Math.PI / 180; root.scale.setScalar(spec.size); root.updateMatrixWorld(true);
  // Everything below is derived from the bones' local transforms, and can be derived again after they moved.
  const home = order.map(b => ({ b, p: b.position.clone(), q: b.quaternion.clone() })), lift = new THREE.Matrix4(), S = new THREE.Matrix4(), raw = {};
  const both = n => [n, n + '_l', n + '_r'].filter(k => bones[k]);
  // local, non-inherited thickness
  const thick = [['pelvis', (g.waist + g.hip) / 2], ['spine_01', g.waist], ['spine_02', (g.waist + g.chest) / 2], ['spine_03', g.chest, 1 + (g.chest - 1) * .7], ['clavicle', 1 + (g.sh - 1) * .8], ['neck_01', g.neck],
    ['upperarm', g.arm], ['lowerarm', g.fore], ['thigh', g.thigh], ['calf', g.calf]].map(([n, x, z = x]) => ({ list: both(n), x, z }));
  // parts scaled as a whole about their first bone
  const hands = ['_l', '_r'].map(s => Object.keys(bones).filter(n => n.endsWith(s) && /^(hand|thumb|index|middle|ring|pinky)/.test(n)).sort((a, b) => (b.startsWith('hand') ? 1 : 0) - (a.startsWith('hand') ? 1 : 0)));
  const about = (list, k) => { if (k === 1) return; const o = V().setFromMatrixPosition(raw[list[0]]); const M = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); for (const n of list) { bones[n].matrixWorld.premultiply(M); raw[n].premultiply(M); } };
  /* live (optional): { bend(bones) changes local rotations, limbs(bones) replaces the pose's own arm IK, breath: chest swell, 0 = as posed } */
  const solve = (live = {}) => {
    for (const { b, p, q } of home) { b.position.copy(p); b.quaternion.copy(q); }
    live.bend?.(bones); holder.updateMatrixWorld(true);
    if (live.limbs) live.limbs(bones); else for (const k of p.ik || []) ik(root, bones, k);
    const swell = 1 + (live.breath || 0);
    for (const { list, x, z } of thick) for (const k of list) { const c = /^spine_0[23]/.test(k) ? swell : 1; (raw[k] ||= new THREE.Matrix4()).copy(bones[k].matrixWorld); bones[k].matrixWorld.multiply(S.makeScale(x * (1 + (c - 1) * .4), 1, z * c)); }
    for (const k in bones) if (!thickSet.has(k)) (raw[k] ||= new THREE.Matrix4()).copy(bones[k].matrixWorld);
    about(['Head'], g.head); for (const h of hands) about(h, g.hand);
    for (const k in bones) { bones[k].matrixWorld.premultiply(lift); raw[k].premultiply(lift); }
  };
  const thickSet = new Set(thick.flatMap(t => t.list));
  solve();
  // meshes
  const add = (m, pal, kind, mirror, maxY) => {
    let geo = m.geometry; if (maxY) { geo = geo.clone(); const p = geo.attributes.position, a = geo.index.array, o = []; for (let i = 0; i < a.length; i += 3) if (Math.min(p.getY(a[i]), p.getY(a[i + 1]), p.getY(a[i + 2])) < maxY) o.push(a[i], a[i + 1], a[i + 2]); geo.setIndex(o); } if (mirror) { geo = geo.clone(); for (const at of ['position', 'normal']) { const x = geo.attributes[at].clone(); for (let i = 0; i < x.count; i++) x.setX(i, -x.getX(i)); geo.setAttribute(at, x); } const ix = geo.index.clone(); for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } geo.setIndex(ix); }
    const mn = [].concat(m.material)[0].name; if (/Superhero_|Hair/.test(mn) && /^(Head|Eyebrows)/.test(m.name)) geo = friendly(geo, spec.sex, /Head/.test(m.name));
    const n = new THREE.SkinnedMesh(geo, [].concat(m.material).map(x => recolour(x, kind || kindOf(x.name), kind ? pal : palFor(x.name, pal)))[0]);
    let bs = m.skeleton.bones.map(b => bones[b.name]), inv = m.skeleton.boneInverses;
    if (mirror) { const sw = m.skeleton.bones.map(b => b.name.replace(/_(l|r)$/, (_, s) => s === 'l' ? '_r' : '_l')); bs = sw.map(n => bones[n]); inv = sw.map(n => m.skeleton.boneInverses[m.skeleton.bones.findIndex(b => b.name === n)]); }
    n.bind(new THREE.Skeleton(bs, inv), m.bindMatrix); n.castShadow = n.receiveShadow = true; n.frustumCulled = false; n.matrixAutoUpdate = false; root.add(n); n.matrixWorld.identity(); return n;
  };
  const palFor = (mn, pal) => { const k = kindOf(mn); return k === 'skin' ? { tint: spec.skin } : k === 'hair' ? { a: spec.hairCol } : pal; };
  const meshes = {};
  await pause();
  for (const pt of spec.parts) { const f = await load(`/assets/char/${pt.from}_${spec.sex}.glb`); f.scene.updateMatrixWorld(true); f.scene.traverse(o => { if (o.isSkinnedMesh && pt.re.test(o.name)) (meshes[o.name + (pt.mirror ? '_mirror' : '')] = add(o, pt.pal, null, pt.mirror, pt.maxY)); }); }
  base.scene.traverse(o => { if (o.isSkinnedMesh && /^(Head|Eyes|Eyebrows)/.test(o.name)) meshes[o.name] = add(o, {}); });
  // hair files carry no texture: borrow the pack's hair texture from the brows
  let hm; base.scene.traverse(o => { if (/Eyebrows/.test(o.name) && o.material) hm = o.material; });
  for (const h of spec.hair || []) { const tied = h === 'Hair_Tied', f = await load(`/assets/hair/${tied ? 'Hair_Buns' : h}.glb`); f.scene.updateMatrixWorld(true); f.scene.traverse(o => { if (o.isSkinnedMesh) { o.material = hm.clone(); o.material.name = 'MI_Hair'; o.material.side = 2; const n = add(o, {}); if (tied) n.geometry = tieBack(n.geometry); meshes['Hair_' + h] = n; } }); }
  const hero = { root, bones, raw, meshes, V, sex: spec.sex, spec, solve, lift };
  // feet on the baseline
  let min = 1e9; const v = V(); for (const k in meshes) if (/Feet/.test(k)) { const m = meshes[k], n = m.geometry.attributes.position.count; m.skeleton.update(); for (let i = 0; i < n; i += 3) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (v.y < min) min = v.y; } }
  if (min > 1e8) min = Math.min(wp({ matrixWorld: raw.ball_l }).y, wp({ matrixWorld: raw.ball_r }).y) - .034 * spec.size;
  lift.makeTranslation(0, -min, 0); solve();
  for (const g of spec.gear || []) { await g(hero); await pause(); }
  // a face made from a photo: src/head.js knows what is inside spec.face
  if (spec.face) { const had = new Set(root.children), { applyFace } = await import('./head.js'); await applyFace(hero, spec.face, THREE); for (const c of root.children) if (!had.has(c) && !c.isSkinnedMesh && !c.userData.bone) { c.userData.bone = 'Head'; c.userData.rest = raw.Head.clone().invert().multiply(c.matrixWorld); } }
  return hero;
}

/* attach a prop: fits its longest side to len metres (times hero size), local transform relative to the bone */
export async function prop(url, { fix } = {}) { const g = (await load(url)).scene.clone(true); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = o.material.clone(); o.material.userData = { env: 1 }; fix && fix(o.material, o); } }); return g; }
