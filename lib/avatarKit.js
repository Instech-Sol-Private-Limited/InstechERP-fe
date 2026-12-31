// The 3D avatar in public/avatar-kit is loaded only on the pages that show it.
import { KIT } from './avatars';

const at = (path) => new URL(KIT + path, window.location.origin).href;
let engine;
let reader;
const loadEngine = () => {
  engine ||= import(/* webpackIgnore: true */ at('stage.js')).catch((err) => { engine = null; throw err; });
  return engine;
};
export const createAvatar = async (canvas, look) => (await loadEngine()).createStage(canvas, { ...look, base: at('assets/') });

export const HAIR = {
  m: [['Hair_SimpleParted', 'Side parting'], ['Hair_Buzzed', 'Very short'], ['', 'No hair']],
  f: [['Hair_Tied', 'Tied back'], ['Hair_Long', 'Long'], ['scarf', 'Headscarf']],
};
export const HAIR_COLOURS = [['#17110f', 'Black'], ['#3a2417', 'Dark brown'], ['#6b4427', 'Brown'], ['#a97c46', 'Blond'], ['#5f2a17', 'Red'], ['#8d8a86', 'Grey']];
export const GLASSES = [['', 'None'], ['#1c1d20', 'Black'], ['#5a3a22', 'Brown'], ['#a8842c', 'Gold']];

// The kit remembers an avatar for each object, so every change needs a new one.
export const specOf = (o) => ({
  f: o.f ? 1 : 0,
  skin: o.skin,
  hairCol: o.hairCol,
  hair: [...(o.hair && o.hair !== 'scarf' ? [o.hair] : []), ...(o.beard && !o.f ? ['Hair_Beard'] : [])],
  scarf: o.hair === 'scarf' ? 1 : 0,
  face: { ...o.face, glasses: o.glasses || '' },
});

const channels = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

// Reads a photo on this device. It is not sent anywhere. Throws an error with a `code` that FaceDialog explains.
export async function readFace(file, before) {
  const failed = (code) => Object.assign(new Error(code), { code });
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw failed('type'); }
  try {
    try {
      reader = await import(/* webpackIgnore: true */ at('src/photo.js'));
      await reader.loadDetector(at('facekit/'));
    } catch { throw failed('kit'); }
    const found = await reader.readPhoto(bitmap, at('facekit/'));
    let { hairCol } = found;
    const [skin, hair] = [channels(found.face.skin), channels(hairCol)];
    // Through very short hair it sees the skin.
    if (light(hair) > light(skin) * 0.62 && hair[0] - hair[2] > 22 && Math.abs((hair[0] - hair[2]) / light(hair) - (skin[0] - skin[2]) / light(skin)) < 0.28) hairCol = HAIR_COLOURS[1][0];
    const guess = found.guess?.hair;
    const style = before.face ? before.hair : before.f ? (guess === 'long' ? 'Hair_Long' : 'Hair_Tied') : guess === 'none' ? 'Hair_Buzzed' : 'Hair_SimpleParted';
    return { ...before, face: found.face, skin: found.skin, photoCol: hairCol, hairCol, hair: style, tip: found.notes?.[0] || '' };
  } catch (err) {
    throw err.code ? err : failed('none');
  } finally {
    bitmap.close?.();
  }
}

const picture = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});
function cut(image, [x, y, w, h], width, height) {
  const canvas = document.createElement('canvas');
  const draw = (scale) => {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.85);
  };
  // Safari cannot write WebP and answers with a larger PNG.
  const result = draw(1);
  return result.length > 380000 ? draw(0.7) : result;
}
// Where the head is: from the highest point of the figure down.
function headBox(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const row = (y) => {
    let from = -1;
    let to = -1;
    for (let x = 0; x < canvas.width; x += 1) if (data[(y * canvas.width + x) * 4 + 3] > 128) { if (from < 0) from = x; to = x; }
    return from < 0 ? null : [from, to];
  };
  let top = 0;
  while (top < canvas.height && !row(top)) top += 1;
  const [from, to] = row(Math.min(canvas.height - 1, top + 75)) || [canvas.width / 2, canvas.width / 2];
  return [(from + to) / 2 - 95, top - 14, 190, 190];
}

// The pictures of somebody's own avatar that colleagues see: the head, and one in every suit. The hands are empty,
// because the work tool is laid over them. `kit` tells these from the first ones, which had a sword.
export async function takePictures(person, rank, onStep) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:-20px;top:0;width:8px;height:10px;visibility:hidden';
  document.body.append(canvas);
  let stage;
  try {
    const take = async (look) => {
      if (stage) await stage.set(look);
      else stage = await createAvatar(canvas, look);
      return picture(await stage.snapshot(960, 1200, { passes: 6 }));
    };
    const suits = [];
    let head;
    for (let suit = 0; suit < 5; suit += 1) {
      onStep?.(suit);
      const image = await take({ person, rank, suit, craft: null });
      if (!suit && !rank) head = cut(image, headBox(image), 132, 132);
      suits.push(cut(image, [59, -28, 842, 1200], 400, 570));
    }
    if (!head) {
      const image = await take({ person, rank: 0, suit: 0, craft: null });
      head = cut(image, headBox(image), 132, 132);
    }
    return { kit: 2, rank, head, suits };
  } finally {
    stage?.dispose();
    canvas.remove();
  }
}
