/* Compiles the small GLSL-style expressions of plate.js into JavaScript closures.
   plate.js uses `new Function` for this offline; a sandboxed page without 'unsafe-eval' may not. build.mjs swaps this in.
   JS(text) -> (p) => number, where p = [x, y, z] in rest-pose metres; in the text x is |p.x| and sx the signed value. */
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const CALLS = {
  max: Math.max, min: Math.min, abs: Math.abs, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan2, pow: Math.pow, exp: Math.exp, floor: Math.floor, sign: Math.sign,
  length: Math.hypot, clamp, fract: v => v - Math.floor(v), step: (e, v) => v < e ? 0 : 1, mix: (a, b, t) => a + (b - a) * t, mod: (a, b) => a - b * Math.floor(a / b),
  smin: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; },
  smoothstep: (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
};
const LEVELS = [
  { '||': (a, b) => () => a() || b() }, { '&&': (a, b) => () => a() && b() },
  { '==': (a, b) => () => a() === b(), '!=': (a, b) => () => a() !== b() },
  { '<': (a, b) => () => a() < b(), '>': (a, b) => () => a() > b(), '<=': (a, b) => () => a() <= b(), '>=': (a, b) => () => a() >= b() },
  { '+': (a, b) => () => a() + b(), '-': (a, b) => () => a() - b() }, { '*': (a, b) => () => a() * b(), '/': (a, b) => () => a() / b() }];

export function JS(text) {
  const tokens = text.match(/\d*\.?\d+(?:e[-+]?\d+)?\.?|\w+|[<>=!]=|&&|\|\||[^\s]/gi) || []; let i = 0;
  const at = { x: 0, y: 0, z: 0, sx: 0 };
  const eat = t => { if (tokens[i] !== t) throw new Error(`field: expected ${t} at ${i} in ${text}`); i++; };
  const choice = () => { const c = level(0); if (tokens[i] !== '?') return c; i++; const a = choice(); eat(':'); const b = choice(); return () => c() ? a() : b(); };
  const level = n => { if (n === LEVELS.length) return unary(); let a = level(n + 1); while (Object.hasOwn(LEVELS[n], tokens[i])) { const op = LEVELS[n][tokens[i++]]; a = op(a, level(n + 1)); } return a; };
  const unary = () => { const t = tokens[i]; if (t === '-') { i++; const v = unary(); return () => -v(); } if (t === '+') { i++; return unary(); } if (t === '!') { i++; const v = unary(); return () => !v(); } return atom(); };
  const atom = () => {
    const t = tokens[i++]; if (t === '(') { const v = choice(); eat(')'); return v; }
    if (/^[\d.]/.test(t)) { const v = parseFloat(t); return () => v; }
    if (Object.hasOwn(at, t)) return t === 'x' ? () => at.x : t === 'y' ? () => at.y : t === 'z' ? () => at.z : () => at.sx;
    if (!Object.hasOwn(CALLS, t)) throw new Error(`field: unknown name ${t} in ${text}`);
    eat('('); const args = [choice()]; while (tokens[i] === ',') { i++; args.push(choice()); } eat(')');
    const f = CALLS[t], [a, b, c] = args; return args.length === 1 ? () => f(a()) : args.length === 2 ? () => f(a(), b()) : () => f(a(), b(), c());
  };
  const run = choice(); if (i < tokens.length) throw new Error(`field: left over "${tokens.slice(i).join('')}" in ${text}`);
  return p => { at.x = Math.abs(p[0]); at.y = p[1]; at.z = p[2]; at.sx = p[0]; return +run(); };
}
