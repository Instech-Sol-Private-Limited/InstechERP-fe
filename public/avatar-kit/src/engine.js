// Soft studio renderer: accumulates many jittered shadowed lights (area light + sky dome) into a float buffer.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
export { THREE, GLTFLoader };
/* some hosts only serve text and pictures: such a page sets PACKED and keeps each binary file as gzip in base64 */
export const unpack = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ': ' + r.status); const t = atob((await r.text()).trim()), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
const loader = new GLTFLoader(), cache = new Map();
/* Asset paths are written '/assets/...'; they are looked up next to this folder unless a page says otherwise. */
let assets = new URL('../assets/', import.meta.url).href;
export const setAssets = url => { assets = new URL(url, document.baseURI).href.replace(/\/?$/, '/'); };
export const load = u => {
  if (!cache.has(u)) { const at = u.replace(/^\/assets\//, assets), p = globalThis.PACKED ? unpack(at + '.txt').then(b => loader.parseAsync(b, at.replace(/[^/]*$/, ''))) : loader.loadAsync(at); p.catch(() => cache.delete(u)); cache.set(u, p); }
  return cache.get(u);
};

/* The look, shared by the pictures (Studio, below) and the live stage. */
export const LOOK = { key: 2.7, keyCol: '#fff3e4', dome: 2.1, domeCol: '#eef2f8', rim: 2.6, rimCol: '#fffaf2', rim2: 1.6, rim2Col: '#dff0ea', env: .95, sat: 1.08 };
export const DIR = { key: [-.62, .85, .95], rim: [.95, .75, -.9], rim2: [-1, .35, -.75] };
export const VIEW = { fov: 17.9, aspect: .8, pos: [0, 1.25, 7.5], look: [0, 1.10, 0], ex: 1.12 };
// Khronos PBR Neutral: keeps hues clean, only rolls off highlights
export const NEUTRAL = 'vec3 neu(vec3 c){float s=.76;float d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float e=1.-s;float np=1.-e*e/(p+e-s);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}';
/* softbox studio for reflections; returns the render target (its .texture is the environment) */
export function studioEnv(renderer) {
  const s = new THREE.Scene(), box = (c, i, x, y, z, sx, sy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x8b8f94); box('#fff3e2', 9, -5, 5, 6, 5, 5); box('#dfeaff', 5, 7, 3, 1, 3, 7); box('#ffffff', 6, 0, 9, -1, 7, 4); box('#e6fff4', 6, 3, 4, -8, 3, 6); box('#ffffff', 4, -7, 2, -5, 2, 6); box('#a89c8c', 1.5, 0, -6, 0, 20, 20);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02); p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}

export class Studio {
  constructor(w, h) {
    this.w = w; this.h = h;
    const r = this.r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: true });
    r.setSize(w, h, false); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
    const o = { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.fr = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
    this.acc = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const vs = 'varying vec2 u0;void main(){u0=uv;gl_Position=vec4(position.xy,0.,1.);}';
    this.addM = new THREE.ShaderMaterial({ uniforms: { t: { value: this.fr.texture }, k: { value: 1 } }, vertexShader: vs,
      fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u0;void main(){vec4 c=texture2D(t,u0);gl_FragColor=min(c,vec4(6.))*k;}',
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.outM = new THREE.ShaderMaterial({ uniforms: { t: { value: this.acc.texture }, ex: { value: 1 } , sat:{value:LOOK.sat}}, vertexShader: vs, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: `uniform sampler2D t;uniform float ex,sat;varying vec2 u0;
      ${NEUTRAL}
      void main(){vec4 c=texture2D(t,u0);float a=clamp(c.a,0.,1.);vec3 l=a>1e-4?c.rgb/a:vec3(0.);l=neu(l*ex);float y=dot(l,vec3(.2126,.7152,.0722));l=clamp(mix(vec3(y),l,sat),0.,1.);
      l=mix(l*12.92,1.055*pow(max(l,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,l));gl_FragColor=vec4(l*a,a);}` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.env = studioEnv(this.r).texture;
  }
  // scene.userData: {update()} must have set matrices already
  render(scene, camera, { N = 48, ex = 1, target = new THREE.Vector3(0, 1, 0), radius = 1.6, look = {} } = {}) {
    const L = { ...LOOK, ...look };
    const r = this.r; scene.environment = this.env; scene.traverse(o => { if (o.isMesh && o.material) for (const m of [].concat(o.material)) if ('envMapIntensity' in m) m.envMapIntensity = (m.userData.env ?? 1) * L.env; });
    const mk = c => { const l = new THREE.DirectionalLight(c, 1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const k = l.shadow.camera; k.left = k.bottom = -radius; k.right = k.top = radius; k.near = .1; k.far = 14; l.shadow.bias = -.0004; l.shadow.normalBias = .012; l.target.position.copy(target); scene.add(l, l.target); return l; };
    const key = mk(L.keyCol), dome = mk(L.domeCol), rim = mk(L.rimCol), rim2 = mk(L.rim2Col); const ls = [key, dome, rim, rim2];
    const h = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
    const set = (l, d) => { l.position.copy(target).addScaledVector(d, 6); l.updateMatrixWorld(); l.target.updateMatrixWorld(); };
    r.setRenderTarget(this.acc); r.clear();
    const v = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const j = i + 1, a = h(j, 2), c = h(j, 3), d = h(j, 5), e = h(j, 7);
      b.set(...DIR.key).normalize(); v.set(a - .5, c - .5, d - .5).multiplyScalar(.75).add(b).normalize(); set(key, v); key.intensity = L.key;
      const y = .02 + .98 * c, rr = Math.sqrt(1 - y * y), ph = 2 * Math.PI * a; v.set(rr * Math.cos(ph), y, rr * Math.sin(ph)); set(dome, v); dome.intensity = L.dome * 1.6 * (v.z > 0 ? 1.15 : .75);
      b.set(...DIR.rim).normalize(); v.set(d - .5, a - .5, e - .5).multiplyScalar(.4).add(b).normalize(); set(rim, v); rim.intensity = L.rim;
      b.set(...DIR.rim2).normalize(); v.set(e - .5, d - .5, a - .5).multiplyScalar(.4).add(b).normalize(); set(rim2, v); rim2.intensity = L.rim2;
      camera.setViewOffset(this.w, this.h, h(j, 2) - .5, h(j, 3) - .5, this.w, this.h); camera.updateProjectionMatrix();
      if (this.floor) this.floor.visible = true; r.setRenderTarget(this.fr); r.clear(); r.render(scene, camera);
      r.autoClear = false; this.quad.material = this.addM; this.addM.uniforms.k.value = 1 / N; r.setRenderTarget(this.acc); r.render(this.qs, this.cam); r.autoClear = true;
    }
    for (const l of ls) { scene.remove(l, l.target); l.shadow.map?.dispose(); l.dispose(); }
    this.outM.uniforms.ex.value = ex; this.quad.material = this.outM; r.setRenderTarget(null); r.clear(); r.render(this.qs, this.cam);
    return r.domElement.toDataURL('image/png');
  }
}
