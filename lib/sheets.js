// Reads and writes Excel files and CSV in the browser. Text stays text in them, so an account number keeps its zeros.
import JSZip from 'jszip';
import { csvBlob } from './csv';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const LONGEST = 32767; // characters Excel takes in one cell
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// eslint-disable-next-line no-control-regex
const escape = (text) => String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letters = (i) => (i < 26 ? '' : letters(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
const column = (ref) => [...ref.replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function cellXml(value, ref, style) {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
}
// `choices` gives a column a list to choose from in Excel.
function sheetXml({ headers, rows, choices = [] }) {
  const widths = headers.map((h, i) => Math.min(Math.max(String(h).length, ...rows.slice(0, 200).map((r) => String(r[i] ?? '').split('\n')[0].length)) + 3, 48));
  const line = (cells, row, style) => `<row r="${row}">${cells.map((c, i) => cellXml(c, letters(i) + row, style)).join('')}</row>`;
  const lists = choices.map((list, i) => [i, `"${(list || []).join(',')}"`, list]).filter(([, text, list]) => list?.length && text.length <= 257 && !list.some((c) => c.includes(',')));
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" style="1" customWidth="1"/>`).join('')}</cols><sheetData>${line(headers, 1, 2)}${rows.map((r, i) => line(r, i + 2, 1)).join('')}</sheetData>${lists.length ? `<dataValidations count="${lists.length}">${lists.map(([i, text]) => `<dataValidation type="list" allowBlank="1" sqref="${letters(i)}2:${letters(i)}5001"><formula1>${escape(text)}</formula1></dataValidation>`).join('')}</dataValidations>` : ''}</worksheet>`;
}

// Style 1 is "Text", so that what somebody types into an empty file keeps its zeros too. Style 2 is the heading.
const STYLES = `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F1EA"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// sheets: [{ name, headers, rows, choices }]
export async function xlsxBlob(sheets) {
  const zip = new JSZip();
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  zip.file('[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  const title = (name) => escape(name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31));
  zip.file('xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets>${sheets.map((s, i) => `<sheet name="${title(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${OFFICE}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', STYLES);
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: `${type}.sheet` });
}

export function saveBlob(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Says which kind it became: a text that is too long for Excel makes it a CSV.
export async function saveTable(name, { headers, rows }, kind = 'xlsx') {
  const fits = rows.every((r) => r.every((c) => String(c ?? '').length <= LONGEST));
  const made = kind === 'xlsx' && fits ? 'xlsx' : 'csv';
  saveBlob(made === 'xlsx' ? await xlsxBlob([{ name, headers, rows }]) : csvBlob([headers, ...rows]), `${name}.${made}`);
  return made;
}

const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];
const textIn = (node) => all(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
const pad = (n) => String(n).padStart(2, '0');

// Excel counts days since 1900, and shows them as a date through the format of the cell.
const DATES = [14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47];
const looksLike = (id, code = '') => {
  const bare = code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '').split(';')[0];
  if (DATES.includes(id) || (/[dmyhs]/i.test(bare) && !/general/i.test(bare))) return 'date';
  return [9, 10].includes(id) || bare.includes('%') ? 'percent' : '';
};
function dateText(serial, from1904) {
  const date = new Date(Math.round((serial + (from1904 ? 1462 : 0) - 25569) * 86400) * 1000);
  const clock = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  if (serial < 1) return clock;
  return date.toISOString().slice(0, 10) + (serial % 1 ? ` ${clock}` : '');
}

async function readXlsx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const xml = async (path) => { const file = zip.file(path); return file ? new DOMParser().parseFromString(await file.async('string'), 'application/xml') : null; };
  const book = await xml('xl/workbook.xml');
  const first = book && all(book, 'sheet')[0];
  const id = first?.getAttributeNS(OFFICE, 'id') || first?.getAttribute('r:id');
  const rel = all((await xml('xl/_rels/workbook.xml.rels')) || document, 'Relationship').find((r) => r.getAttribute('Id') === id);
  const target = rel?.getAttribute('Target') || '';
  const sheet = target && (await xml(target.startsWith('/') ? target.slice(1) : `xl/${target}`));
  if (!sheet) throw new Error('no sheet');
  const from1904 = ['1', 'true'].includes(all(book, 'workbookPr')[0]?.getAttribute('date1904'));
  const strings = await xml('xl/sharedStrings.xml').then((doc) => (doc ? all(doc, 'si').map(textIn) : []));
  const styles = await xml('xl/styles.xml');
  const codes = Object.fromEntries((styles ? all(styles, 'numFmt') : []).map((f) => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]));
  const looks = styles ? [...(all(styles, 'cellXfs')[0]?.children || [])].map((x) => looksLike(Number(x.getAttribute('numFmtId')), codes[x.getAttribute('numFmtId')])) : [];
  const value = (c) => {
    const type = c.getAttribute('t');
    if (type === 'inlineStr') return textIn(c);
    const raw = all(c, 'v')[0]?.textContent ?? '';
    if (raw === '' || type === 'e') return '';
    if (type === 's') return strings[Number(raw)] ?? '';
    if (type === 'b') return raw === '1' ? 'Yes' : 'No';
    if (type === 'str') return raw;
    if (type === 'd') return raw.replace('T', ' ').slice(0, 16);
    const look = looks[Number(c.getAttribute('s') || 0)];
    if (look === 'date') return dateText(Number(raw), from1904);
    return look === 'percent' ? Math.round(Number(raw) * 1e8) / 1e6 : Number(raw);
  };
  const rows = [];
  let at = -1;
  for (const row of all(sheet, 'row')) {
    at = row.getAttribute('r') ? Number(row.getAttribute('r')) - 1 : at + 1;
    const cells = [];
    let i = -1;
    for (const c of all(row, 'c')) {
      i = c.getAttribute('r') ? column(c.getAttribute('r')) : i + 1;
      if (i < 200) cells[i] = value(c);
    }
    if (at < 100000) rows[at] = Array.from(cells, (v) => v ?? '');
  }
  return Array.from(rows, (r) => r || []);
}

function readCsv(text) {
  const head = text.slice(0, text.indexOf('\n') < 0 ? undefined : text.indexOf('\n'));
  const mark = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = [[]];
  let cell = '';
  let quoted = false;
  // The quote that keeps Excel from running a formula is not part of the text.
  const end = () => { rows[rows.length - 1].push(cell.replace(/^'(?=[=+\-@\t\r])/, '')); cell = ''; };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark) end();
    else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') cell += c;
  }
  end();
  return rows;
}

// The first sheet of an Excel file, or a CSV: { headers, rows }. Empty rows stay, so the numbers match the file.
export async function readSheet(file) {
  const buffer = await file.arrayBuffer();
  const start = new Uint8Array(buffer.slice(0, 4));
  let rows;
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new Error('This is an old Excel file, or it has a password. Save it as .xlsx without a password first.');
  if (start[0] === 0x50 && start[1] === 0x4b) {
    rows = await readXlsx(buffer).catch(() => { throw new Error('This Excel file could not be read. Save it again as .xlsx, or as CSV.'); });
  } else {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { text = new TextDecoder('windows-1252').decode(buffer); }
    if (/^\s*[{[]/.test(text) || text.includes('\u0000')) throw new Error('Choose an Excel file (.xlsx) or a CSV.');
    rows = readCsv(text.replace(/^\uFEFF/, ''));
  }
  const at = rows.findIndex((r) => r.some((c) => String(c).trim() !== ''));
  if (at < 0) throw new Error('This file is empty.');
  const body = rows.slice(at + 1);
  while (body.length && !body[body.length - 1].some((c) => String(c).trim() !== '')) body.pop();
  if (!body.length) throw new Error('This file has headings, but no rows.');
  return { headers: rows[at], rows: body };
}
