// Reads a face out of a photo, on this device. The photo is never sent anywhere; what comes back are the lines of the face.
// Throws an error with a `code`: none, many, small, side, type or kit.
import { trace } from './trace';

const KIT = '/card-kit/';
const failed = (code) => Object.assign(new Error(code), { code });
let kit;
const load = () => {
  kit ||= (async () => {
    const at = (file) => new URL(KIT + file, window.location.origin).href;
    const V = await import(/* webpackIgnore: true */ at('vision_bundle.js'));
    const files = { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') };
    const faces = await V.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: at('face.task'), delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2 });
    const hair = await V.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: at('hair.tflite'), delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    return { faces, hair };
  })().catch((err) => { kit = null; throw err; });
  return kit;
};
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const between = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export async function readFace(file) {
  let photo;
  try { photo = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw failed('type'); }
  try {
    let tools;
    try { tools = await load(); } catch { throw failed('kit'); }
    const k = Math.min(1, 1280 / Math.max(photo.width, photo.height));
    const small = canvasOf(photo.width * k, photo.height * k);
    small.getContext('2d').drawImage(photo, 0, 0, small.width, small.height);
    const found = tools.faces.detect(small).faceLandmarks.map((f) => f.map((p) => [p.x * photo.width, p.y * photo.height]));
    const tall = (f) => between(f[10], f[152]);
    found.sort((a, b) => tall(b) - tall(a));
    if (!found.length) throw failed('none');
    if (found[1] && tall(found[1]) > tall(found[0]) * 0.6) throw failed('many');
    const [f] = found;
    if (tall(f) < 50) throw failed('small');
    // A square around the head, straightened, always the same size.
    const N = 640;
    const square = canvasOf(N, N);
    const g = square.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#888';
    g.fillRect(0, 0, N, N);
    g.imageSmoothingQuality = 'high';
    g.translate(N / 2, N / 2);
    g.rotate(-Math.atan2(f[263][1] - f[33][1], f[263][0] - f[33][0]));
    g.scale(N / (tall(f) * 2.6), N / (tall(f) * 2.6));
    g.drawImage(photo, -(f[10][0] + f[152][0]) / 2, -(f[10][1] + f[152][1]) / 2);
    const again = tools.faces.detect(square).faceLandmarks[0]?.map((p) => [p.x * N, p.y * N]);
    if (!again) throw failed('none');
    const [left, right] = [again[168][0] - again[234][0], again[454][0] - again[168][0]];
    if (Math.abs(left - right) / (left + right) > 0.5) throw failed('side');
    const result = tools.hair.segment(square);
    const mask = result.confidenceMasks[1];
    const { beard, lip, ...face } = trace(again, mask.getAsFloat32Array(), mask.width, g.getImageData(0, 0, N, N).data, N);
    result.close?.();
    const [r, gr, b] = face.skin;
    return {
      face,
      // A first guess, for its owner to correct.
      beard: beard < 0.56 ? 'full' : beard < 0.68 ? 'stubble' : undefined,
      bald: !face.hair.length || undefined,
      tip: r * 0.3 + gr * 0.59 + b * 0.11 < 62 ? 'dark' : Math.abs(left - right) / (left + right) > 0.3 ? 'turned' : '',
    };
  } catch (err) {
    throw err.code ? err : failed('none');
  } finally { photo.close(); }
}
