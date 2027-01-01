// The picture on a card. It is drawn once on this device, kept, and only drawn again when something on it changes.
const DRAWING = 2; // raise it when the artwork changes, so that kept pictures are drawn again
const STORE = 'cards';
const [W, H] = [720, 1008];
const made = new Map();
const waiting = new Map();
let worker;
let last = 0;

async function svgOf(look) {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url));
      worker.onmessage = ({ data }) => {
        const call = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.error) call?.[1](new Error(data.error)); else call?.[0](data.svg);
      };
      worker.onerror = () => {
        worker = null;
        for (const [, no] of waiting.values()) no(new Error('worker'));
        waiting.clear();
      };
    } catch { worker = null; }
  }
  const here = async () => (look.rival ? (await import('./rivals')).rivalSvg(look.rival) : (await import('./card')).cardSvg(look));
  if (!worker) return here();
  last += 1;
  const id = last;
  return new Promise((yes, no) => { waiting.set(id, [yes, no]); worker.postMessage({ id, look }); }).catch(here);
}

async function draw(look) {
  const source = URL.createObjectURL(new Blob([await svgOf(look)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.getContext('2d').drawImage(image, 0, 0, W, H);
    return await new Promise((yes, no) => { canvas.toBlob((blob) => (blob ? yes(blob) : no(new Error('canvas'))), 'image/webp', 0.9); });
  } finally { URL.revokeObjectURL(source); }
}

// The landscape and the back are the same for everybody of a craft, so a face does not make them new pictures.
const SHARED = ['sky', 'land', 'back'];
const textOf = ({ rival, craft, rank, stage, art, part }) => JSON.stringify([DRAWING, rival || craft, SHARED.includes(part) ? 0 : rank, stage || 0, SHARED.includes(part) ? 0 : art || 0, part || 0]);
function nameOf(text) { // two short sums of the text, enough to tell a few hundred cards apart
  let [a, b] = [5381, 52711];
  for (let i = 0; i < text.length; i += 1) { a = Math.imul(a, 33) ^ text.charCodeAt(i); b = Math.imul(b, 31) + text.charCodeAt(i); }
  return `/card-picture/${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${text.length}`;
}
const open = async () => { try { return await caches.open(STORE); } catch { return null; } }; // not there without https, or in private windows

async function find(look, text, keep) {
  const store = keep ? await open() : null;
  const name = nameOf(text);
  const kept = await store?.match(name).catch(() => null);
  const blob = kept ? await kept.blob() : await draw(look);
  if (store && !kept) {
    const old = await store.keys().catch(() => []);
    await Promise.all(old.slice(0, Math.max(0, old.length - 250)).map((k) => store.delete(k)));
    await store.put(name, new Response(blob, { headers: { 'Content-Type': blob.type } })).catch(() => {});
  }
  return URL.createObjectURL(blob);
}

// look: { craft, rank, stage, art, part } or { rival }. `part` is one layer of a card that moves. `keep: false` while somebody is still trying things out.
export function cardPicture(look, { keep = true } = {}) {
  const text = textOf(look);
  if (!made.has(text)) {
    made.set(text, find(look, text, keep).catch((err) => { made.delete(text); throw err; }));
    if (made.size > 300) {
      const [oldest, url] = made.entries().next().value;
      made.delete(oldest);
      url.then((u) => setTimeout(() => URL.revokeObjectURL(u), 60000)).catch(() => {});
    }
  }
  return made.get(text);
}
// When somebody signs out, the cards of the team don't stay behind on a shared computer.
export const forgetCards = () => { try { caches.delete(STORE).catch(() => {}); } catch { /* nothing was kept */ } };
