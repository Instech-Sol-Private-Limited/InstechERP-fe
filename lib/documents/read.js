// Reads the Word and PDF files that people upload, in the browser. Nothing here runs until somebody chooses a file.
import JSZip from 'jszip';
import { MM } from './pages';

const round = (n) => Math.round(n * 10) / 10;
const toBase64 = (buffer) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(new Blob([buffer]));
});

// A picture for a document: not larger than it needs to be, and always a kind that Word can show.
export async function readPicture(file, most = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('This picture could not be read. Use a PNG or JPG file.')); img.src = url; });
    const scale = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(Math.round(img.naturalWidth * scale), 1);
    canvas.height = Math.max(Math.round(img.naturalHeight * scale), 1);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    // A photo is much smaller as a JPG; a logo or signature needs its clear background.
    const png = canvas.toDataURL('image/png');
    return { src: file.type === 'image/jpeg' && png.length > 300000 ? canvas.toDataURL('image/jpeg', 0.88) : png, width: canvas.width };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ── PDF ──────────────────────────────────────────────────────────────────────
export async function openPdf(buffer) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.mjs')]);
  globalThis.pdfjsWorker = worker;
  return pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)), isEvalSupported: false }).promise;
}

async function drawPage(page, wantsLook = true) {
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(200 / 72, 2600 / size.height) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;
  if (!wantsLook) return { canvas };
  let look = canvas.toDataURL('image/png');
  if (look.length > 2.5 * 1024 * 1024) look = canvas.toDataURL('image/jpeg', 0.9);
  return { canvas, look, width: round((size.width / 72) * 25.4), height: round((size.height / 72) * 25.4) };
}

// The pages of a PDF as pictures, one after the other: phones cannot show a PDF inside a page.
export async function drawPdf(blob, onPage, most = 40) {
  const pdf = await openPdf(await blob.arrayBuffer());
  try {
    for (let n = 1; n <= Math.min(pdf.numPages, most); n += 1) {
      const { canvas } = await drawPage(await pdf.getPage(n), false); // eslint-disable-line no-await-in-loop
      if (!onPage(canvas, pdf.numPages)) return;
    }
  } finally {
    pdf.destroy();
  }
}

// The tallest empty part of the page, in mm from the top and the bottom. A line counts as empty when it has one colour.
function emptyPart({ canvas, height }) {
  const { width: w, height: h } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, w, h);
  let best = [0, 0];
  let start = null;
  for (let y = 0; y <= h; y += 1) {
    let empty = y < h;
    if (empty) {
      const row = y * w * 4;
      const mid = row + (w >> 1) * 4;
      let other = 0;
      // The outer edges can have a coloured band all the way down.
      for (let x = Math.round(w * 0.12); x < w * 0.88; x += 2) {
        const i = row + x * 4;
        if (Math.abs(data[i] - data[mid]) + Math.abs(data[i + 1] - data[mid + 1]) + Math.abs(data[i + 2] - data[mid + 2]) > 40) other += 1;
      }
      empty = other < 2;
    }
    if (empty && start === null) start = y;
    if (!empty && start !== null) {
      if (y - start > best[1] - best[0]) best = [start, y];
      start = null;
    }
  }
  const scale = height / h;
  return { top: best[0] * scale, bottom: height - best[1] * scale, size: (best[1] - best[0]) / h };
}

const marginsFrom = (top, bottom) => ({ top: Math.min(Math.max(Math.ceil(top) + 6, 18), 120), right: 20, bottom: Math.min(Math.max(Math.ceil(bottom) + 5, 16), 110), left: 20 });
const escapeText = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// A PDF only knows where letters are, so lines are put together again by their place on the page.
async function pdfText(pdf) {
  const lines = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 30); n += 1) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    let last;
    items.filter((i) => i.str !== undefined).forEach((i) => {
      const y = i.transform[5];
      const size = Math.abs(i.transform[3]) || i.height || 10;
      if (last && last.page === n && Math.abs(last.y - y) < size * 0.4) last.text += i.str;
      else if (i.str.trim()) {
        last = { page: n, y, size, text: i.str };
        lines.push(last);
      }
    });
  }
  const sizes = lines.map((l) => l.size).sort((a, b) => a - b);
  const usual = sizes[Math.floor(sizes.length / 2)] || 10;
  const parts = [];
  lines.forEach((l, i) => {
    const before = lines[i - 1];
    const text = l.text.replace(/\s+/g, ' ').trim();
    const title = l.size > usual * 1.18;
    const bullet = /^[•●▪◦\-–]\s+/.test(text);
    const same = before && before.page === l.page && before.y - l.y < Math.max(l.size, before.size) * 1.65 && before.y > l.y && !title && !bullet && Math.abs(before.size - l.size) < 1;
    if (same && parts.length && parts[parts.length - 1].kind !== 'h') parts[parts.length - 1].text += ` ${text}`;
    else parts.push({ kind: title ? 'h' : bullet ? 'li' : 'p', text: bullet ? text.replace(/^\S+\s+/, '') : text });
  });
  return parts.map(({ kind, text }) => (kind === 'h' ? `<h2>${escapeText(text)}</h2>` : kind === 'li' ? `<ul><li><p>${escapeText(text)}</p></li></ul>` : `<p>${escapeText(text)}</p>`)).join('').replaceAll('</ul><ul>', '');
}

async function readPdf(buffer) {
  const pdf = await openPdf(buffer).catch((err) => { throw new Error(err?.name === 'PasswordException' ? 'This PDF has a password. Save it without one and try again.' : 'This PDF could not be read.'); });
  try {
    const first = await drawPage(await pdf.getPage(1));
    const second = pdf.numPages > 1 ? await drawPage(await pdf.getPage(2)) : null;
    const empty = emptyPart(first);
    const text = await pdfText(pdf);
    const words = text.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
    return {
      kind: 'pdf', width: first.width, height: first.height, first: first.look, next: second && emptyPart(second).size > 0.35 ? second.look : '',
      margins: empty.size > 0.3 ? marginsFrom(empty.top, empty.bottom) : { top: 45, right: 20, bottom: 30, left: 20 },
      hasPaper: true, isPaper: empty.size > 0.35, text: words > 5 ? text : '', isText: words > 90,
    };
  } finally {
    pdf.destroy();
  }
}

// ── Word ─────────────────────────────────────────────────────────────────────
const frame = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 60)); });

// Draws two empty pages with the header and footer of the file, and takes them as they are.
async function wordPaper(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const main = await zip.file('word/document.xml')?.async('string');
  if (!main) throw new Error('This file is not a normal Word file. Open it in Word and save it as .docx.');
  const sections = main.match(/<w:sectPr[\s>][\s\S]*?<\/w:sectPr>/g) || [];
  const section = [...sections].reverse().find((s) => /headerReference|footerReference/.test(s));
  const parts = await Promise.all(Object.keys(zip.files).filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n)).map((n) => zip.file(n).async('string')));
  if (!section || !parts.some((x) => /<w:drawing|<w:pict|<w:object/.test(x) || x.replace(/<[^>]*>/g, '').trim())) return null;
  const from = main.indexOf('>', main.indexOf('<w:body')) + 1;
  zip.file('word/document.xml', `${main.slice(0, from)}<w:p/><w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p/>${section}${main.slice(main.lastIndexOf('</w:body>'))}`);
  const { renderAsync } = await import('docx-preview');
  const box = document.createElement('div');
  const styles = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-10000px;top:0;width:2000px';
  // Closed off, so the styles of the file do not touch the ERP while it is measured.
  const host = document.createElement('div');
  host.style.cssText = box.style.cssText;
  // Nothing of the ERP's own look may be measured along (Paper.js does the same).
  host.style.cssText = `all:initial;display:block;${host.style.cssText}`;
  document.body.appendChild(host);
  host.attachShadow({ mode: 'open' }).append(styles, box);
  box.style.cssText = '';
  try {
    await renderAsync(await zip.generateAsync({ type: 'blob' }), box, styles, { className: 'docx', inWrapper: false, breakPages: true, useBase64URL: true, renderHeaders: true, renderFooters: true, experimental: false });
    await frame();
    const pages = [...box.querySelectorAll('section.docx')].slice(0, 2);
    if (!pages.length) return null;
    const css = [...styles.querySelectorAll('style')].map((s) => s.outerHTML).join('');
    const page = pages[0].getBoundingClientRect();
    const attr = (name, fallback) => Number((section.match(new RegExp(`<w:pgMar [^>]*w:${name}="(-?[\\d.]+)"`)) || [])[1] ?? fallback) / (1440 / 25.4);
    const size = (name, fallback) => Number((section.match(new RegExp(`<w:pgSz [^>]*w:${name}="([\\d.]+)"`)) || [])[1] ?? fallback) / (1440 / 25.4);
    const height = round(size('h', 16838));
    const head = pages[0].querySelector('header')?.getBoundingClientRect();
    const foot = pages[0].querySelector('footer')?.getBoundingClientRect();
    const looks = pages.map((p) => {
      const article = p.querySelector('article');
      if (article) article.innerHTML = '';
      // Pictures are drawn as a div inside a paragraph. Read again as HTML, that would divide the paragraph in two.
      p.querySelectorAll('p div').forEach((div) => {
        const span = document.createElement('span');
        [...div.attributes].forEach((a) => span.setAttribute(a.name, a.value));
        span.append(...div.childNodes);
        div.replaceWith(span);
      });
      return css + p.outerHTML;
    });
    return {
      width: round(size('w', 11906)), height, first: looks[0], next: looks[1] && looks[1] !== looks[0] ? looks[1] : '',
      margins: {
        top: Math.round(Math.max(Math.abs(attr('top', 1440)), head?.height ? (head.bottom - page.top) / MM + 4 : 0)), right: Math.round(attr('right', 1440)),
        bottom: Math.round(Math.max(Math.abs(attr('bottom', 1440)), foot?.height ? height - (foot.top - page.top) / MM + 4 : 0)), left: Math.round(attr('left', 1440)),
      },
    };
  } finally {
    host.remove();
  }
}

async function readWord(buffer) {
  const mammoth = (await import('mammoth/mammoth.browser')).default || (await import('mammoth/mammoth.browser'));
  const [paper, { value }] = await Promise.all([wordPaper(buffer), mammoth.convertToHtml({ arrayBuffer: buffer })]);
  const words = value.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
  return { kind: 'word', ...(paper || {}), hasPaper: !!paper, isPaper: !!paper, text: words || /<img/.test(value) ? value : '', isText: words > 25 };
}

// { kind, file, name, hasPaper, isPaper, width, height, margins, first, next, text, isText }
export async function readUpload(file) {
  if (file.size > 7 * 1024 * 1024) throw new Error('The file can be at most 7 MB.');
  if (/\.doc$/i.test(file.name)) throw new Error('This is an old Word file. Open it in Word and save it as .docx.');
  const buffer = await file.arrayBuffer();
  const start = new TextDecoder('latin1').decode(buffer.slice(0, 5));
  const read = start === '%PDF-' ? await readPdf(buffer) : start.startsWith('PK') ? await readWord(buffer).catch((err) => { throw /Word/.test(err.message) ? err : new Error('This Word file could not be read. Open it in Word, save it again as .docx, and try once more.'); }) : null;
  if (!read) throw new Error('Choose a Word (.docx) or PDF file.');
  return { ...read, fileName: file.name.slice(0, 120), name: file.name.replace(/\.[^.]+$/, '').slice(0, 80), file: await toBase64(buffer) };
}
