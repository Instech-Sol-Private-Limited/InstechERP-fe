// Makes a PDF of a document in the browser, the same pages as the print. Each page is a picture, so what an employee
// receives looks exactly like the document and cannot be edited by accident.
import { htmlOf, lookHtml } from '../../components/documents/Paper';
import { MM, splitPages } from './pages';

const DPI = 192;

const loadPicture = async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};
const xml = (html) => {
  const box = document.createElement('div');
  box.innerHTML = html;
  return new XMLSerializer().serializeToString(box);
};
// The browser draws HTML as a picture when it is inside an SVG.
const drawHtml = (html, css, width, height) => loadPicture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width * (DPI / 96)}" height="${height * (DPI / 96)}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}">${xml(`<style>${css}</style>${html}`)}</foreignObject></svg>`,
)}`);

// The rules for the text of documents, and the ones that start every page the same.
function textRules() {
  const rules = [];
  const read = (list) => [...list].forEach((rule) => {
    if (rule instanceof CSSStyleRule && (/\.doc-(text|field|break|plain)/.test(rule.selectorText) || /^(\*|html|body|h1|p|ol|ul|li|table|img|a|b|hr|blockquote|:|button)/.test(rule.selectorText))) rules.push(rule.cssText);
    else if (rule instanceof CSSLayerBlockRule) read(rule.cssRules);
  });
  [...document.styleSheets].forEach((sheet) => { try { read(sheet.cssRules); } catch { /* from elsewhere */ } });
  return `${rules.join('\n')}\n.doc-field,.doc-field-block{background:none!important;color:inherit!important}`;
}

function toPdf(pages, width, height) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let size = 0;
  const add = (part) => { const bytes = typeof part === 'string' ? encoder.encode(part) : part; parts.push(bytes); size += bytes.length; };
  const object = (n, ...body) => { offsets[n] = size; add(`${n} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
  const [w, h] = [width, height].map((mm) => ((mm / 25.4) * 72).toFixed(2));
  add('%PDF-1.4\n%\u00e2\u00e3\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pages.forEach((p, i) => {
    const n = 3 + i * 3;
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>\nstream\n`, p.data, '\nendstream');
  });
  const start = size;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export async function makePdf({ content, labels, paper }) {
  const { width, height, margins: m } = paper;
  const [w, h] = [width * MM, height * MM];
  const css = textRules();
  const looks = new Map();
  const lookOf = (page) => {
    const look = paper.first && ((page > 0 && paper.next) || paper.first);
    if (look && !looks.has(look)) looks.set(look, paper.kind === 'pdf' ? loadPicture(look) : drawHtml(lookHtml(look, width, height), '', w, h));
    return looks.get(look);
  };
  const pages = [];
  for (const [i, html] of splitPages(htmlOf(content, labels), paper).entries()) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((width / 25.4) * DPI);
    canvas.height = Math.round((height / 25.4) * DPI);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const look = await lookOf(i);
    if (look) context.drawImage(look, 0, 0, canvas.width, canvas.height);
    const text = await drawHtml(`<div class="doc-text" style="position:absolute;box-sizing:border-box;left:${m.left}mm;right:${m.right}mm;top:${m.top}mm">${html}</div>`, css, w, h);
    context.drawImage(text, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.92); });
    if (!blob) throw new Error('This browser could not make the PDF.');
    pages.push({ data: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
  }
  return toPdf(pages, width, height);
}
