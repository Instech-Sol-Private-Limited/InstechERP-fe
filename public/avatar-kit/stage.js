/* An avatar, live. See README.md for the options.
     const stage = await createStage(canvas, { person, rank, suit, craft, base });
     await stage.set({ suit: 3 });  stage.cheer();  stage.turnTo(Math.PI);  const png = await stage.snapshot(960, 1200);  stage.dispose(); */
import { THREE, VIEW, setAssets, studioEnv } from './src/engine.js';
import { buildHero } from './src/hero.js';
import { soldier, PEOPLE, RANKS, SUITS, CRAFTS } from './src/soldiers.js';
import { addLights, aim, bakeSky, clearCape, dress } from './light.js';
import { createMotion, findLids, smooth } from './motion.js';
export { PEOPLE, RANKS, SUITS, CRAFTS };

const KEEP = 4;            // finished avatars kept in memory, so going back to a suit is instant
const SWEEP = .85;         // seconds for a change of suit
const CHEER = [.5, 1.0, .6]; // up, two small pumps, down
const RATIOS = [1.5, 1.25, 1, .75];
const REST = 5, STOP = 12;  // seconds without a touch: first half the frames, then none until somebody comes back
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const index = (list, v) => { const i = typeof v === 'string' && isNaN(v) ? list.findIndex(n => n.toLowerCase() === v.toLowerCase()) : Number(v); if (!(i >= 0 && i < list.length)) throw new Error(`stage: "${v}" is not one of ${list.join(', ')}`); return i | 0; };
const craftOf = c => CRAFTS.includes(c) ? c : null; // unknown: empty hands
/* let the browser paint and answer input between heavy steps */
let turnStart = 0; const pause = (force) => { if (force !== true && performance.now() - turnStart < 12) return; return new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); turnStart = performance.now(); ok(); }; c.port2.postMessage(0); }); };

export async function createStage(canvas, { person = 'smith', rank = 0, suit = 0, craft = null, base } = {}) {
  setAssets(base ?? new URL('./assets/', import.meta.url).href);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = VIEW.ex;
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; const lights = addLights(scene);
  const camera = new THREE.PerspectiveCamera(VIEW.fov, VIEW.aspect, .5, 30); camera.position.set(...VIEW.pos); camera.lookAt(...VIEW.look); camera.updateMatrixWorld();
  let env = studioEnv(renderer); scene.environment = env.texture;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- one finished avatar ---- */
  const cache = new Map(), ids = new WeakMap(); let nextId = 0;
  const keyOf = w => { let p = w.person; if (typeof p === 'object') { if (!ids.has(p)) ids.set(p, '#' + nextId++); p = ids.get(p); } return `${p}|${w.rank}|${w.suit}|${w.craft ?? ''}`; };
  async function makeFigure(w) {
    let spec; if (typeof w.person === 'object') { const id = '\0live'; PEOPLE[id] = { hair: [], hairCol: '#1d1512', skin: [1, .9, .85], ...w.person }; try { spec = soldier(id, w.rank, w.suit, w.craft); } finally { delete PEOPLE[id]; } spec.face = w.person.face; }
    else { if (!Object.hasOwn(PEOPLE, w.person)) throw new Error(`stage: nobody called "${w.person}"`); spec = soldier(w.person, w.rank, w.suit, w.craft); spec.face ??= PEOPLE[w.person].face; }
    const time = {}; let t0 = performance.now(); const lap = n => { const t = performance.now(); time[n] = Math.round(t - t0); t0 = t; };
    spec.pause = pause; await pause(true); const hero = await buildHero(spec), root = hero.root, motion = createMotion(hero); lap('build'); await pause();
    // pieces that are not skin follow one bone each; what has no bone stays with the figure
    const inv = new THREE.Matrix4(), pieces = [], skins = [], meshes = [], uniforms = { uWipe: { value: new THREE.Vector3(0, 0, 0) }, uCloth: { value: new THREE.Vector4(0, 0, 1, 0) }, uBlink: { value: 0 }, uEye: { value: new THREE.Vector2() }, uEyeAt: { value: new THREE.Vector3() } };
    hero.solve(); const skeletons = [];
    for (const top of root.children) {
      if (top.isSkinnedMesh) { skins.push(top); meshes.push(top); const s = top.skeleton, same = skeletons.find(k => k.bones.length === s.bones.length && k.bones.every((b, i) => b === s.bones[i]) && k.boneInverses.every((m, i) => m === s.boneInverses[i] || m.equals(s.boneInverses[i]))); if (same) top.skeleton = same; else { skeletons.push(s); s.update(); } continue; }
      const { bone, rest } = top.userData; inv.copy(top.matrixWorld).invert();
      top.traverse(o => { if (!o.isMesh) return; meshes.push(o); pieces.push({ o, bone, rest: bone && rest.clone().multiply(inv.clone().multiply(o.matrixWorld)), home: o.matrixWorld.clone(), upright: (top === motion.tool || top === motion.tablet) && { rest, home: top.matrixWorld.clone(), local: inv.clone().multiply(o.matrixWorld) }, drift: top.name === 'embers' }); });
    }
    // what was put on last lies on top: draw it first, so covered layers cost next to nothing. The cape hides least from the front.
    meshes.forEach((m, i) => { m.renderOrder = m.name === 'cape' ? 1 : -i; });
    const capeMesh = meshes.find(m => m.name === 'cape'); if (capeMesh?.geometry.index) { clearCape(capeMesh, skins, root); lap('cape'); await pause(); }
    // eyes and lids
    const { Eyes } = hero.meshes, heads = Object.entries(hero.meshes).filter(([k, m]) => /^(Head|Eyebrows)/.test(k) && m.visible && m.parent).sort(([a]) => /^Head/.test(a) ? -1 : 1).map(([, m]) => m); let lids = null;
    if (Eyes?.visible && Eyes.parent && heads.length && /^Head/.test(Object.keys(hero.meshes).find(k => hero.meshes[k] === heads[0]))) { try { lids = findLids(Eyes, heads); } catch (e) { console.warn('stage: no blinking for this head', e); } }
    lap('lids'); await pause(); await bakeSky(renderer, meshes.filter(m => !m.material.transparent), pause); lap('sky');
    if (lids) { uniforms.uEyeAt.value.copy(lids.centre); heads.forEach((m, i) => m.geometry.setAttribute('lid', new THREE.BufferAttribute(lids.lids[i], 3))); }
    const done = new Set(); for (const m of meshes) for (const x of [].concat(m.material)) { if (done.has(x)) continue; done.add(x); if ('envMapIntensity' in x) x.envMapIntensity = (x.userData.env ?? 1) * .95; dress(x, uniforms, { ...(lids && heads.includes(m) ? { LIVE_LID: 1 } : {}), ...(lids && m === Eyes ? { LIVE_EYE: 1 } : {}), ...(m.geometry.attributes.st ? { LIVE_CAPE: 1 } : {}) }); }
    const f = { root, hero, motion, pieces, skins, meshes, uniforms, skeletons, materials: done, height: 2.15 }; place(f, 0, 0);
    await renderer.compileAsync(root, camera, scene); lap('shaders'); f.time = time; return f;
  }
  function freeFigure(f) { for (const m of f.meshes) { m.geometry.dispose(); m.customDepthMaterial?.dispose(); } for (const m of f.materials) m.dispose(); for (const s of f.skeletons) s.dispose(); scene.remove(f.root); }
  /* one build at a time; a wish that was overtaken by a newer one is skipped */
  let line = Promise.resolve(), building = false;
  function figure(w, wanted = () => true) {
    const k = keyOf(w), had = cache.get(k); if (had) { cache.delete(k); cache.set(k, had); return Promise.resolve(had); } // newest last
    return line = line.catch(() => { }).then(async () => {
      if (dead || !wanted()) return null; if (cache.has(k)) return cache.get(k); building = true; let f; try { f = await makeFigure(w); } finally { building = false; } if (dead) { freeFigure(f); return null; } cache.set(k, f);
      for (const [k2, o] of cache) { if (cache.size <= KEEP) break; if (o !== f && o !== current && o !== leaving) { cache.delete(k2); freeFigure(o); } } return f;
    });
  }

  /* ---- where everything is this frame ---- */
  const turnM = new THREE.Matrix4(), M = new THREE.Matrix4(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(); let raised = 0;
  function place(f, turn, t) {
    turnM.makeRotationY(turn); const raw = f.hero.raw; for (const m of f.skins) m.matrixWorld.copy(turnM);
    for (const p of f.pieces) {
      // tool and tablet go where the arm goes, but keep their own upright stand; the planted tool only leaves the ground for a cheer
      if (p.upright) { p0.setFromMatrixPosition(M.multiplyMatrices(raw[p.bone], p.upright.rest)); if (p.bone === 'hand_r') p0.lerp(p1.setFromMatrixPosition(p.upright.home), 1 - Math.min(1, raised * 12)); p.o.matrixWorld.multiplyMatrices(turnM, M.copy(p.upright.home).setPosition(p0)).multiply(p.upright.local); }
      else if (p.bone) p.o.matrixWorld.multiplyMatrices(turnM, raw[p.bone]).multiply(p.rest);
      else { p.o.matrixWorld.multiplyMatrices(turnM, p.home); if (p.drift) p.o.matrixWorld.elements[13] += .014 * Math.sin(t * .9) * idle; }
    }
  }

  /* ---- state ---- */
  const want = { person, rank: index(RANKS, rank), suit: index(SUITS, suit), craft: craftOf(craft) }; let current = null, leaving = null, sweep = null, token = 0;
  let turn = 0, turnGoal = 0, speed = 0, swing = 0, drag = null, idle = 0, cheerAt = -1, blinkAt = 2.5, pointer = null, touched = 0;
  const head = { yaw: 0, pitch: 0 }, eye = { yaw: 0, pitch: 0 }; let clock = 0, last = 0, frame = 0, visible = true, onPage = true, dead = false, lost = false, dirty = true;
  let even = false, sweepStep = .016, usual = 16, drawn = 0, level = 0, slow = 0, count = 0, rested = 0; const watch = { ms: 0, frames: 0 };

  /* ---- size ---- */
  const ratio = () => Math.min(devicePixelRatio || 1, RATIOS[level]);
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight); renderer.setPixelRatio(ratio()); renderer.setSize(w, h, false); frameFor(w / h); dirty = true; wake();
  }
  /* close = 0 shows the whole avatar, 1 the head and shoulders */
  let close = 0, closeGoal = 0; const eyeAt = new THREE.Vector3();
  function frameFor(aspect, k = close) {
    const mix = (a, b) => a + (b - a) * k, h = current ? eyeAt.setFromMatrixPosition(current.hero.raw.Head) : eyeAt.set(0, 1.6, 0), up = raised * (1 - k), fov = mix(VIEW.fov, 4.3) * (1 + .12 * up); // a step back while the tool is up
    camera.aspect = aspect; camera.fov = aspect >= VIEW.aspect ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * VIEW.aspect / aspect) * 180 / Math.PI;
    camera.position.set(mix(VIEW.pos[0], h.x), mix(VIEW.pos[1], h.y - 1.15), VIEW.pos[2]); camera.lookAt(mix(VIEW.look[0], h.x), mix(VIEW.look[1], h.y + .075) + .11 * up, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  }

  /* ---- one frame ---- */
  const cheerNow = () => { if (cheerAt < 0) return 0; const t = clock - cheerAt, [a, b, c] = CHEER; if (t >= a + b + c) { cheerAt = -1; return 0; } if (calm.matches) return 1; return t < a ? smooth(t / a) : t < a + b ? 1 - .1 * (1 - Math.cos((t - a) / b * 4 * Math.PI)) : 1 - smooth((t - a - b) / c); };
  const follow = (o, k, goal, rate, dt) => { o[k] += (goal - o[k]) * (1 - Math.exp(-rate * dt)); };
  function draw(dt) {
    // turning: follow the finger, coast after it, or ease to where the keyboard points
    if (!drag) { if (Math.abs(speed) > .02) { turnGoal += speed * dt; speed *= Math.exp(-3.2 * dt); } else speed = 0; }
    if (Math.abs(closeGoal - close) > .001) { close += (closeGoal - close) * (calm.matches ? 1 : 1 - Math.exp(-6 * dt)); if (Math.abs(closeGoal - close) <= .001) close = closeGoal; frameFor(canvas.clientWidth / Math.max(1, canvas.clientHeight)); }
    const before = turn; turn += (turnGoal - turn) * (calm.matches ? 1 : 1 - Math.exp(-(drag ? 26 : 9) * dt)); const rate = dt ? (turn - before) / dt : 0; swing += (clamp(-rate * .13, -.42, .42) - swing) * (1 - Math.exp(-5 * dt));
    idle += ((calm.matches ? 0 : 1) - idle) * (1 - Math.exp(-1.5 * dt));
    // looking: eyes first, then the head, only while the face is towards us
    const yaw0 = wrap(turn + current.root.rotation.y), front = clamp((1.9 - Math.abs(yaw0)) / .5, 0, 1); let ly = 0, lp = 0;
    if (pointer && !calm.matches && cheerAt < 0) { const r = canvas.getBoundingClientRect(), hy = .5 - (1.62 * current.root.scale.x - VIEW.look[1]) / 2.37; ly = clamp(wrap(Math.atan((pointer.x - r.left - r.width / 2) / r.height * 1.9) - yaw0), -.95, .95) * front; lp = clamp(Math.atan((pointer.y - r.top - hy * r.height) / r.height * 1.1), -.3, .42) * front; }
    follow(head, 'yaw', clamp(ly, -.6, .6), 4.5, dt); follow(head, 'pitch', lp * .6, 4.5, dt); follow(eye, 'yaw', clamp(ly - head.yaw, -.30, .30), 16, dt); follow(eye, 'pitch', clamp(lp - head.pitch, -.18, .2), 16, dt);
    const lidT = clock - blinkAt; let blink = 0; if (!calm.matches) { if (lidT > .26) blinkAt = clock + 2.2 + 3.6 * Math.random(); else if (lidT > 0) blink = lidT < .09 ? smooth(lidT / .09) : 1 - smooth((lidT - .11) / .15); }
    const state = { t: clock, idle, look: head, cheer: cheerNow() }; if (raised !== state.cheer) { raised = state.cheer; frameFor(canvas.clientWidth / Math.max(1, canvas.clientHeight)); }
    for (const f of [current, leaving]) { if (!f) continue; f.motion.apply(state); place(f, turn, clock); const u = f.uniforms; u.uBlink.value = Math.max(blink, Math.min(.34, .34 * state.cheer)); u.uEye.value.set(eye.yaw, eye.pitch); u.uCloth.value.set(clock, swing, idle + .001, 0); }
    // the sweep of light
    if (sweep) {
      const k = clamp((sweep.t += sweepStep) / SWEEP, 0, 1), y = -.12 + (2.5) * (k * k * (3 - 2 * k)), glow = Math.sin(Math.PI * clamp(k * 1.05, 0, 1)) ** .5; current.uniforms.uWipe.value.set(y, 1, glow);
      if (leaving) leaving.uniforms.uWipe.value.set(y, -1, glow); for (const [f, on] of [[current, k > .45], [leaving, k <= .45]]) if (f) for (const m of f.meshes) m.castShadow = on && !m.material.transparent;
      if (k >= 1) endSweep();
    }
    // breathing moves shadows by a hair: half the updates will do unless something bigger moves
    renderer.shadowMap.autoUpdate = busy() || dirty || (even = !even); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = true; dirty = false;
  }
  function endSweep() { if (!sweep) return; const s = sweep; sweep = null; if (leaving) { leaving.uniforms.uWipe.value.set(0, 0, 0); scene.remove(leaving.root); leaving = null; } current.uniforms.uWipe.value.set(0, 0, 0); for (const m of current.meshes) m.castShadow = !m.material.transparent; dirty = true; s.done(); }

  const busy = () => sweep || drag || close !== closeGoal || cheerAt >= 0 || Math.abs(turnGoal - turn) > 1e-4 || Math.abs(speed) > .02;
  function tick(now) {
    frame = 0; if (dead || lost || !current || !visible || !onPage) return; const gap = now - last; last = now; const dt = clamp(gap / 1000, 0, .05); sweepStep = clamp(gap / 1000, 0, .2);
    if (calm.matches && !busy() && !dirty) return; // nothing moves: nothing to draw
    if (rested > STOP && !busy() && !dirty) return; // nobody is playing with it: leave the computer alone
    frame = requestAnimationFrame(tick);
    // standing still for a while: 30 frames a second are enough for breathing, and kinder to a laptop's battery
    rested += dt; if (busy() || pointer?.fresh) { rested = 0; if (pointer) pointer.fresh = false; }
    if (rested > REST && (count ^= 1)) { clock += dt; return; }
    if (building && usual > 45 && now - drawn < 900) { clock += dt; return; } // a slow machine: leave the time to the build
    if (!building) usual += (Math.min(gap, 1000) - usual) * .15; drawn = now;
    clock += dt; draw(rested > REST ? dt * 2 : dt);
    if (rested <= REST && gap < 400) { watch.ms += gap; if (++watch.frames >= 45) { const mean = watch.ms / watch.frames; watch.ms = watch.frames = 0; slow = mean > 23 ? slow + 1 : 0; if (slow >= 2 && level < RATIOS.length - 1) { slow = 0; do level++; while (level < RATIOS.length - 1 && RATIOS[level] >= (devicePixelRatio || 1)); if (level >= 2) shadowSize(512); resize(); } } }
  }
  function shadowSize(n) { for (const l of [lights.key, lights.rim]) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.radius = n < 1024 ? 1.8 : 3.2; l.shadow.map?.dispose(); l.shadow.map = null; } }
  function wake() { if (!frame && !dead && !lost && current && visible && onPage) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  /* ---- input ---- */
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); }, off = [];
  const old = { touchAction: canvas.style.touchAction, cursor: canvas.style.cursor }; canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab';
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0; if (!canvas.hasAttribute('role')) canvas.setAttribute('role', 'img');
  if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label', 'Your avatar in 3D. Drag or use the arrow keys to turn, press Enter to cheer.');
  on(canvas, 'pointerdown', e => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, time: e.timeStamp, moved: false }; speed = 0; turnGoal = turn; try { canvas.setPointerCapture(e.pointerId); } catch { } canvas.style.cursor = 'grabbing'; wake(); });
  on(canvas, 'pointermove', e => { if (!drag || e.pointerId !== drag.id) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; if (!drag.moved) { drag.moved = true; drag.last = e.clientX; } const d = (e.clientX - drag.last) / Math.max(160, canvas.clientWidth) * 3.6, dt = Math.max(.004, (e.timeStamp - drag.time) / 1000); turnGoal += d; speed = speed * .6 + d / dt * .4; drag.last = e.clientX; drag.time = e.timeStamp; wake(); });
  const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; canvas.style.cursor = 'grab'; if (e.timeStamp - d.time > 90 || calm.matches) speed = 0; speed = clamp(speed, -7, 7); if (!d.moved && e.type === 'pointerup') cheer(); wake(); };
  on(canvas, 'pointerup', drop); on(canvas, 'pointercancel', drop);
  on(window, 'pointermove', e => { if (e.pointerType !== 'mouse') return; const b = canvas.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) { pointer = null; return; } pointer = { x: e.clientX, y: e.clientY, fresh: true }; rested = 0; wake(); }, { passive: true }); on(document.documentElement, 'pointerleave', () => { pointer = null; }); on(window, 'blur', () => { pointer = null; });
  on(canvas, 'keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const step = e.shiftKey ? Math.PI / 4 : Math.PI / 12; if (e.key === 'ArrowLeft') turnGoal -= step; else if (e.key === 'ArrowRight') turnGoal += step; else if (e.key === 'Home') turnGoal = Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) cheer(); } else return; speed = 0; e.preventDefault(); wake(); });
  on(calm, 'change', () => { dirty = true; wake(); }); on(document, 'visibilitychange', () => { onPage = !document.hidden; onPage ? wake() : endSweep(); }); onPage = !document.hidden;
  const seen = new IntersectionObserver(l => { visible = l.at(-1).isIntersecting; visible ? wake() : endSweep(); }), sized = new ResizeObserver(resize); seen.observe(canvas); sized.observe(canvas);
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; });
  on(canvas, 'webglcontextrestored', () => setTimeout(() => { if (dead) return; env = studioEnv(renderer); scene.environment = env.texture; for (const l of [lights.key, lights.rim]) { l.shadow.map = null; } lost = false; resize(); }));

  /* ---- the API ---- */
  function cheer() { if (cheerAt >= 0 && clock - cheerAt < CHEER[0] + CHEER[1]) return; cheerAt = clock; wake(); }
  async function set(next = {}) {
    const w = { person: next.person ?? want.person, rank: next.rank === undefined ? want.rank : index(RANKS, next.rank), suit: next.suit === undefined ? want.suit : index(SUITS, next.suit), craft: next.craft === undefined ? want.craft : craftOf(next.craft) }, mine = ++token, prev = { ...want }; Object.assign(want, w);
    let f; try { f = await figure(w, () => mine === token); } catch (e) { if (mine === token) Object.assign(want, prev); throw e; }
    if (dead || mine !== token || !f || f === current) return; endSweep(); // a newer wish came in meanwhile, or nothing changes
    const from = current; current = f; scene.add(f.root); // shown from here on
    if (calm.matches) { if (from) scene.remove(from.root); f.uniforms.uWipe.value.set(0, 0, 0); for (const m of f.meshes) m.castShadow = !m.material.transparent; dirty = true; wake(); return; }
    leaving = from; watch.ms = watch.frames = 0; return new Promise(done => { sweep = { t: 0, done }; wake(); if (!visible || !onPage || lost) endSweep(); });
  }
  /* a picture with the same framing and pose as tools/render.cjs; the soft light is averaged over a few directions */
  async function snapshot(w = 960, h = 1200, { passes = 8 } = {}) {
    let f, n; do { n = token; f = await figure({ ...want }); } while (n !== token); if (dead || lost || !f) throw new Error('stage: no picture, the drawing context is gone');
    const shown = scene.children.filter(o => o.isGroup), wipe = f.uniforms.uWipe.value.clone(), shadow = f.meshes.map(m => m.castShadow); for (const o of shown) scene.remove(o); scene.add(f.root); f.uniforms.uWipe.value.set(0, 0, 0); for (const m of f.meshes) m.castShadow = !m.material.transparent;
    f.uniforms.uBlink.value = 0; f.uniforms.uEye.value.set(0, 0); f.uniforms.uCloth.value.set(0, 0, 0, 0); f.hero.solve(); raised = 0; place(f, 0, 0);
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); frameFor(w / h, 0); const gl = renderer.getContext(), px = new Uint8Array(w * h * 4), sum = new Float32Array(w * h * 4), d = new THREE.Vector3(), part = (i, b) => { let k = 1, x = 0; while (i > 0) { k /= b; x += k * (i % b); i = Math.floor(i / b); } return x; };
    for (let i = 1; i <= passes; i++) {
      for (const [l, spread] of [[lights.key, .75], [lights.rim, .4]]) aim(l, d.set(part(i, 2) - .5, part(i, 3) - .5, part(i, 5) - .5).multiplyScalar(spread).add(l.userData.dir).normalize());
      camera.setViewOffset(w, h, part(i, 2) - .5, part(i, 3) - .5, w, h); renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let k = 0; k < px.length; k++) sum[k] += px[k];
    }
    camera.clearViewOffset(); for (const l of [lights.key, lights.rim]) aim(l, l.userData.dir);
    scene.remove(f.root); for (const o of shown) scene.add(o); f.uniforms.uWipe.value.copy(wipe); f.meshes.forEach((m, i) => { m.castShadow = shadow[i]; }); resize(); if (current && frame) draw(0); // back before the browser paints
    const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d'), img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, t = (y * w + x) * 4, a = sum[s + 3]; if (!a) continue; const k = 255 / a; img.data[t] = sum[s] * k; img.data[t + 1] = sum[s + 1] * k; img.data[t + 2] = sum[s + 2] * k; img.data[t + 3] = a / passes; }
    c.putImageData(img, 0, 0); return out.toDataURL('image/png');
  }
  function dispose() {
    if (dead) return; dead = true; cancelAnimationFrame(frame); seen.disconnect(); sized.disconnect(); for (const f of off) f(); Object.assign(canvas.style, old); sweep?.done(); sweep = null;
    for (const f of cache.values()) freeFigure(f); cache.clear(); for (const l of [lights.key, lights.rim]) l.shadow.map?.dispose(); env.dispose(); renderer.dispose();
  }
  const stage = { set, cheer, salute: cheer, snapshot, dispose, focus(k, now) { closeGoal = k; if (now) { close = k; frameFor(canvas.clientWidth / Math.max(1, canvas.clientHeight)); } dirty = true; wake(); }, turnTo(rad, now) { speed = 0; turnGoal = rad; if (now) turn = rad; dirty = true; wake(); },
    /* for tests and tuning */ debug: { renderer, scene, camera, lights, get figure() { return current; }, get level() { return level; }, get turn() { return turn; }, still(s = {}) { cancelAnimationFrame(frame); frame = 0; const keep = clock; clock = s.t ?? 0; if (s.turn !== undefined) turn = turnGoal = s.turn; const a = cheerAt, b = blinkAt; blinkAt = 1e9; idle = s.idle ?? idle; if (s.cheer !== undefined) cheerAt = s.cheer; if (s.blink !== undefined) blinkAt = clock - s.blink; draw(0); clock = keep; cheerAt = a; blinkAt = b; } } };
  resize(); try { await figure({ ...want }); } catch (e) { dispose(); throw e; } set(); return stage;
}
