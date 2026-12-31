/* Light for the live stage. The pictures add up dozens of shadowed lights per image; here the same light is split into
   - three directional lights (key and rim with soft shadow maps, second rim without),
   - the studio environment for reflections, identical to the pictures,
   - the wide "dome" from above as a sky term whose shadowing is baked once per soldier into the vertices (attribute `sky`). */
import { THREE, LOOK, DIR, NEUTRAL } from './src/engine.js';

/* Tone mapping inside the material shaders instead of a full-screen pass: same curve and saturation as the pictures, and the browser's own antialiasing keeps working. */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  `${NEUTRAL}\nvec3 CustomToneMapping(vec3 color){vec3 l=neu(min(color,vec3(6.))*toneMappingExposure);float y=dot(l,vec3(.2126,.7152,.0722));return clamp(mix(vec3(y),l,${LOOK.sat.toFixed(3)}),0.,1.);}`);

const DOME = LOOK.dome * 1.6 * .95; // mean strength of the dome light in engine.js
export function addLights(scene) {
  const make = (color, strength, dir, map) => {
    const l = new THREE.DirectionalLight(color, strength); l.target.position.set(0, 1, 0); l.userData.dir = new THREE.Vector3(...dir).normalize();
    if (map) { l.castShadow = true; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, { left: -1.45, right: 1.45, top: 1.45, bottom: -1.45, near: 2, far: 10 }); l.shadow.bias = -.0006; l.shadow.normalBias = .014; l.shadow.radius = 3.2; }
    scene.add(l, l.target); aim(l, l.userData.dir); return l;
  };
  const sky = new THREE.HemisphereLight(LOOK.domeCol, 0, DOME / 2); sky.position.set(0, 1, 0); sky.updateMatrixWorld(); scene.add(sky);
  return { key: make(LOOK.keyCol, LOOK.key, DIR.key, 1024), rim: make(LOOK.rimCol, LOOK.rim, DIR.rim, 1024), rim2: make(LOOK.rim2Col, LOOK.rim2, DIR.rim2), sky };
}
export const aim = (light, dir) => { light.position.copy(light.target.position).addScaledVector(dir, 6); light.updateMatrixWorld(); light.target.updateMatrixWorld(); };

/* ---- material hook: every material keeps its own shader and gets the live extras on top -------------------------- */
const VERTEX = `attribute vec2 sky;varying vec2 vSky;varying float vHigh;uniform vec4 uCloth;
#ifdef LIVE_LID
attribute vec3 lid;uniform float uBlink;
#endif
#ifdef LIVE_EYE
uniform vec3 uEyeAt;uniform vec2 uEye;
#endif
#ifdef LIVE_CAPE
// the cape hangs behind the body axis: it trails a turn, more towards the hem, and stirs a little
vec3 cloth(vec3 p){float t=st.y*st.y,a=uCloth.y*t,c=cos(a),s=sin(a);p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x);
  p.z-=uCloth.z*t*(.010+.010*sin(uCloth.x*1.05+st.x*1.7)+.005*sin(uCloth.x*1.9-st.y*5.+st.x*4.));p.x+=uCloth.z*t*.006*sin(uCloth.x*.8+st.y*3.);return p;}
#endif
`;
const FRAGMENT = `varying vec2 vSky;varying float vHigh;uniform vec3 uWipe;float gSky=1.;float gRough=0.;
`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  // the key and rims are soft area lights in the pictures: widen their highlights to match
  .replace('IncidentLight directLight;', 'IncidentLight directLight;\ngSky=clamp(gl_FrontFacing?vSky.x:vSky.y,0.,1.);gRough=material.roughness;material.roughness=pow(gRough*gRough*gRough*gRough+.028,.25);')
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 2\ndirectLight.color*=gSky;\n#endif')
  .replace('#if defined( RE_IndirectDiffuse )', 'material.roughness=gRough;\n#if defined( RE_IndirectDiffuse )')
  .replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance+=getHemisphereLightIrradiance(hemisphereLights[i],geometryNormal)*gSky*(1.+.21*geometryNormal.z);');
// the dome as seen in polished metal
const MIRROR = `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular ) && ( NUM_HEMI_LIGHTS > 0 )
{vec3 r=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);float w=.08+.9*material.roughness;radiance+=hemisphereLights[0].skyColor*.3183*smoothstep(-w,w,r.y)*gSky;}
#endif`;
export function dress(material, uniforms, defines = {}) {
  const before = material.onBeforeCompile, plain = material.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey, key = plain ? before.toString() : material.customProgramCacheKey();
  material.defines = { ...material.defines, ...defines }; material.toneMapped = true;
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => VERTEX + m)
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
#ifdef LIVE_LID
transformed+=lid*uBlink;
#endif
#ifdef LIVE_EYE
{vec3 c=vec3(sign(position.x)*uEyeAt.x,uEyeAt.yz),q=transformed-c;float a=uEye.x,b=uEye.y;q=vec3(q.x*cos(a)+q.z*sin(a),q.y,q.z*cos(a)-q.x*sin(a));q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.z*cos(b)+q.y*sin(b));transformed=c+q;}
#endif
#ifdef LIVE_CAPE
transformed=cloth(transformed);
#endif`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSky=sky;vHigh=(modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => FRAGMENT + m)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uWipe.y!=0.&&(vHigh-uWipe.x)*uWipe.y>0.)discard;')
      .replace('#include <lights_fragment_begin>', () => LIGHTS).replace('#include <lights_fragment_maps>', () => MIRROR)
      // the sweep of light that carries a change of suit
      .replace('#include <tonemapping_fragment>', 'if(uWipe.y!=0.){float d=abs(vHigh-uWipe.x);gl_FragColor.rgb+=vec3(1.,.96,.88)*uWipe.z*(1.7*exp(-d*d*3200.)+.42*exp(-d*9.))*gl_FragColor.a;}\n#include <tonemapping_fragment>');
  };
  material.customProgramCacheKey = () => 'live' + key; material.needsUpdate = true;
}

/* ---- sky shadowing, baked per vertex ------------------------------------------------------------------------------
   All meshes are posed once on the CPU into one point cloud and one shadow caster. For each of N directions of the dome the caster is
   drawn into a depth map, and every point adds up whether it sees the sky, for its front and its back. The result returns as an attribute, so it survives a lost context. */
const DIRS = 40, SIZE = 512;
export async function bakeSky(renderer, meshes, pause) {
  const parts = []; let n = 0, ni = 0; for (const o of meshes) { const g = o.geometry, c = g.attributes.position.count, i = g.index ? g.index.count : c; parts.push({ o, g, c, i }); n += c; ni += i; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint32Array(ni); let v0 = 0, i0 = 0, load = 0;
  for (const p of parts) {
    pose(p.o, P, N, v0); const ix = p.g.index?.array; for (let i = 0; i < p.i; i++) I[i0 + i] = v0 + (ix ? ix[i] : i); p.at = v0; v0 += p.c; i0 += p.i;
    if ((load += p.c) > 12000) { load = 0; await pause(); }
  }
  const W = 512, H = Math.ceil(n / W), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('nrm', new THREE.BufferAttribute(N, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1));
  const cloud = new THREE.BufferGeometry(); cloud.setAttribute('position', geo.attributes.position); cloud.setAttribute('nrm', geo.attributes.nrm);
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }, depth = new THREE.WebGLRenderTarget(SIZE, SIZE, near), sum = new THREE.WebGLRenderTarget(W, H, { ...near, type: THREE.HalfFloatType, depthBuffer: false }), out = new THREE.WebGLRenderTarget(W, H, { ...near, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-1.45, 1.45, 1.45, -1.45, .5, 7), light = new THREE.Matrix4(), dir = new THREE.Vector3();
  const caster = new THREE.Mesh(geo, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: 2, blending: THREE.NoBlending }));
  const points = new THREE.Points(cloud, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { map: { value: depth.texture }, light: { value: light }, dir: { value: dir }, size: { value: new THREE.Vector2(W, H) } },
    vertexShader: `#include <packing>
      attribute vec3 nrm;uniform sampler2D map;uniform mat4 light;uniform vec3 dir;uniform vec2 size;varying vec4 v;
      float lit(vec3 p){vec3 q=(light*vec4(p,1.)).xyz*.5+.5;float s=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1),float(i>>1))-.5;s+=step(q.z-.0009,unpackRGBAToDepth(texture2D(map,q.xy+o/${SIZE}.)));}return s*.25;}
      void main(){float d=dot(nrm,dir),a=max(d,0.),b=max(-d,0.);v=vec4(a>0.?a*lit(position+nrm*.012):0.,a,b>0.?b*lit(position-nrm*.012):0.,b);
        float i=float(gl_VertexID);gl_PointSize=1.;gl_Position=vec4((vec2(mod(i,size.x),floor(i/size.x))+.5)/size*2.-1.,0.,1.);}`,
    fragmentShader: 'varying vec4 v;void main(){gl_FragColor=v;}' }));
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: sum.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4((c.x+.2)/(c.y+.2),(c.z+.2)/(c.w+.2),0.,1.);}' }));
  for (const o of [caster, points, flat]) { o.frustumCulled = false; o.matrixAutoUpdate = false; }
  const draw = (o, target, clear, alpha) => { if (clear !== undefined) { renderer.setClearColor(clear, alpha); renderer.setRenderTarget(target); renderer.clear(); } else renderer.setRenderTarget(target); renderer.render(o, cam); };
  const auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
  for (let k = 0; k < DIRS; k++) {
    const y = .03 + .97 * (k + .5) / DIRS, r = Math.sqrt(1 - y * y), a = k * 2.399963; dir.set(r * Math.cos(a), y, r * Math.sin(a));
    cam.position.set(0, 1.05, 0).addScaledVector(dir, 3.7); cam.lookAt(0, 1.05, 0); cam.updateMatrixWorld(); light.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    draw(caster, depth, 0xffffff, 1); draw(points, sum, ...(k ? [] : [0, 0]));
    renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows; // leave everything as it was while the page takes its turn
    if (k % 8 === 7) await pause();
  }
  renderer.autoClear = false; draw(flat, out, 0, 0); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(out, 0, 0, W, H, px); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.autoClear = auto;
  for (const { o, g, c, at } of parts) {
    const s = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { s[i * 4] = px[(at + i) * 4]; s[i * 4 + 1] = px[(at + i) * 4 + 1]; }
    const own = new THREE.BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.setIndex(g.index); own.groups = g.groups; // pack geometry is shared between soldiers, its shading is not
    own.setAttribute('sky', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(s, 4), 2, 0, true)); o.geometry = own;
  }
  for (const x of [geo, cloud, depth, sum, out, caster.material, points.material, flat.geometry, flat.material]) x.dispose();
}
/* one mesh into world space, positions and normals */
function pose(o, P, N, at) {
  const a = o.geometry.attributes, n = a.position.count, p = plain(a.position), q = plain(a.normal), m = new Float32Array(16);
  const bones = o.isSkinnedMesh && o.skeleton.boneMatrices, si = bones && plain(a.skinIndex), sw = bones && plain(a.skinWeight); if (!bones) m.set(o.matrixWorld.elements);
  for (let i = 0; i < n; i++) {
    if (bones) { m.fill(0); for (let j = 0; j < 4; j++) { const w = sw[i * 4 + j]; if (!w) continue; const b = si[i * 4 + j] * 16; for (let k = 0; k < 15; k++) m[k] += bones[b + k] * w; } }
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], u = q[i * 3], v = q[i * 3 + 1], w = q[i * 3 + 2], k = (at + i) * 3;
    P[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    const X = m[0] * u + m[4] * v + m[8] * w, Y = m[1] * u + m[5] * v + m[9] * w, Z = m[2] * u + m[6] * v + m[10] * w, l = Math.hypot(X, Y, Z) || 1; N[k] = X / l; N[k + 1] = Y / l; N[k + 2] = Z / l;
  }
}
/* The cape is laid out for the front view. Seen from behind, an armoured back or a heel must not come through it, so wherever the
   figure reaches further back than the cloth, the cloth gives way, and its surroundings follow in an even slope. */
export function clearCape(cape, skins, root) {
  const inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3(), step = .02, nx = 80, ny = 110, back = new Float32Array(nx * ny).fill(9), cell = (x, y) => { const i = Math.round(x / step) + nx / 2, j = Math.round(y / step); return i > 0 && j > 0 && i < nx - 1 && j < ny - 1 ? j * nx + i : -1; };
  for (const o of skins) { const n = o.geometry.attributes.position.count, P = new Float32Array(n * 3), used = new Uint8Array(n), ix = o.geometry.index?.array; if (ix) for (const i of ix) used[i] = 1; else used.fill(1); pose(o, P, new Float32Array(n * 3), 0); for (let i = 0; i < n; i++) { if (!used[i]) continue; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv); const c = cell(v.x, v.y); if (c >= 0) for (const d of [0, 1, -1, nx, -nx]) if (v.z < back[c + d]) back[c + d] = v.z; } }
  const a = cape.geometry.attributes.position, n = a.count, push = new Float32Array(n), ix = cape.geometry.index.array; let any = 0;
  for (let i = 0; i < n; i++) { const c = cell(a.getX(i), a.getY(i)); if (c >= 0 && back[c] < 9) { push[i] = Math.min(.2, Math.max(0, a.getZ(i) - back[c] + .011)); any = Math.max(any, push[i]); } } if (!any) return;
  const pull = (i, j) => { if (push[i] <= push[j]) return; const f = push[i] - .45 * Math.hypot(a.getX(i) - a.getX(j), a.getY(i) - a.getY(j)); if (f > push[j]) push[j] = f; };
  for (let k = 0; k < 14; k++) for (let i = 0; i < ix.length; i += 3) { pull(ix[i], ix[i + 1]); pull(ix[i + 1], ix[i]); pull(ix[i + 1], ix[i + 2]); pull(ix[i + 2], ix[i + 1]); pull(ix[i + 2], ix[i]); pull(ix[i], ix[i + 2]); }
  for (let i = 0; i < n; i++) a.setZ(i, a.getZ(i) - push[i]); cape.geometry.computeVertexNormals();
}
/* plain numbers from an attribute, whatever its storage */
function plain(a) {
  if (!a.isInterleavedBufferAttribute && !a.normalized) return a.array; const s = a.itemSize, o = new Float32Array(a.count * s), get = ['getX', 'getY', 'getZ', 'getW'];
  for (let j = 0; j < s; j++) { const g = get[j]; for (let i = 0; i < a.count; i++) o[i * s + j] = a[g](i); } return o;
}
