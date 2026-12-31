// Writes a document as a Word file. On a Word letterhead the text goes into the company's own file, so its header and
// footer stay exactly as they were made; a PDF letterhead becomes a picture behind the text.
import JSZip from 'jszip';

const TWIP = 1440 / 25.4; // in a mm
const EMU = 9525; // in a px
const FONT = 'Arial';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const hex = (color) => {
  if (!color) return null;
  if (color.startsWith('#')) return (color.length < 7 ? [...color.slice(1, 4)].map((c) => c + c).join('') : color.slice(1, 7)).toUpperCase();
  const n = (color.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  return n.length === 3 ? n.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() : null;
};
const points = (size) => (size ? parseFloat(size) * (size.endsWith('px') ? 0.75 : 1) : null);
const JC = { center: 'center', right: 'right', justify: 'both' };
// The same sizes as .doc-text in globals.css: [points, space before, space after].
const HEADINGS = { 1: [20, 0, 10], 2: [14, 6, 6], 3: [11.5, 6, 4] };

const blankDocx = () => ({
  '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
  'word/document.xml': `${XML}<w:document ${W}><w:body><w:sectPr/></w:body></w:document>`,
  'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`,
});

const readDataUrl = (src) => {
  const [, type, data] = src.match(/^data:image\/(\w+);base64,(.+)$/s) || [];
  return type ? { ext: type === 'jpeg' ? 'jpg' : type, data } : null;
};
const sizeInBrowser = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
  img.onerror = () => resolve(null);
  img.src = src;
});

const graphic = (rel, id, cx, cy) => `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="${REL}" r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
const WP = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';

// `paper`: { kind, width, height, margins, first, next }. `file` is the original Word letterhead.
export async function toWord({ content, paper, file, labels = {}, output = 'blob', sizeOf = sizeInBrowser }) {
  const word = paper.kind === 'word' && file;
  const zip = word ? await JSZip.loadAsync(file) : new JSZip();
  if (!word) Object.entries(blankDocx()).forEach(([name, text]) => zip.file(name, text));
  const read = async (name) => (zip.file(name) ? zip.file(name).async('string') : null);
  let types = await read('[Content_Types].xml');
  let rels = (await read('word/_rels/document.xml.rels')) || blankDocx()['word/_rels/document.xml.rels'];
  const main = await read('word/document.xml');
  if (!main) throw new Error('This letterhead is not a normal Word file.');

  let count = 0;
  const addType = (ext, type) => { if (!new RegExp(`Extension="${ext}"`, 'i').test(types)) types = types.replace(/(<Types[^>]*>)/, `$1<Default Extension="${ext}" ContentType="${type}"/>`); };
  const addPart = (part, type) => { types = types.replace('</Types>', `<Override PartName="${part}" ContentType="${type}"/></Types>`); };
  const relXml = (id, type, target, outside) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${esc(target)}"${outside ? ' TargetMode="External"' : ''}/>`;
  const addRel = (type, target, outside) => {
    count += 1;
    const id = `erp${count}`;
    rels = /<Relationships[^>]*\/>/.test(rels) ? rels.replace(/<Relationships([^>]*)\/>/, `<Relationships$1>${relXml(id, type, target, outside)}</Relationships>`) : rels.replace('</Relationships>', `${relXml(id, type, target, outside)}</Relationships>`);
    return id;
  };
  const addMedia = (src) => {
    const image = readDataUrl(src);
    if (!image) return null;
    count += 1;
    const name = `erp-${count}.${image.ext}`;
    addType(image.ext, `image/${image.ext === 'jpg' ? 'jpeg' : image.ext}`);
    zip.file(`word/media/${name}`, image.data, { base64: true });
    return name;
  };

  const { width, height, margins: m } = paper;
  const roomPx = ((width - m.left - m.right) * 96) / 25.4;
  const lists = []; // every numbered list counts by itself

  // ── Text ───────────────────────────────────────────────────────────────────
  const runProps = (marks = [], look = {}) => {
    const has = (t) => marks.find((x) => x.type === t);
    const style = has('textStyle')?.attrs || {};
    const link = has('link');
    const color = hex(style.color) || (link ? '0F6B47' : look.color || '15171B');
    const font = esc((style.fontFamily || FONT).split(',')[0].replace(/['"]/g, '').trim());
    const size = Math.round((points(style.fontSize) || look.size || 11) * 2);
    const back = hex(has('highlight') && (has('highlight').attrs?.color || '#FFF3B0'));
    const bold = look.bold || has('bold');
    return `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:b${bold ? '' : ' w:val="0"'}/><w:i${has('italic') ? '' : ' w:val="0"'}/>${has('strike') ? '<w:strike/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${has('underline') || link ? '<w:u w:val="single"/>' : ''}${back ? `<w:shd w:val="clear" w:color="auto" w:fill="${back}"/>` : ''}</w:rPr>`;
  };
  const run = (node, look) => {
    const props = runProps(node.marks, look);
    if (node.type === 'hardBreak') return `<w:r>${props}<w:br/></w:r>`;
    const text = node.type === 'field' ? `[${labels[node.attrs.key] || node.attrs.key}]` : node.text;
    const xml = `<w:r>${props}${String(text ?? '').split('\t').map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`).join('<w:tab/>')}</w:r>`;
    const link = node.marks?.find((x) => x.type === 'link')?.attrs?.href;
    return link ? `<w:hyperlink xmlns:r="${REL}" r:id="${addRel('hyperlink', link, true)}">${xml}</w:hyperlink>` : xml;
  };
  const para = (node, { look, before = 0, after = 8, num = '', indent = '', keep = '', extra = '' } = {}) =>
    `<w:p><w:pPr>${keep}${num}<w:spacing w:before="${Math.round(before * 20)}" w:after="${Math.round(after * 20)}" w:line="302" w:lineRule="auto"/>${indent}<w:contextualSpacing w:val="0"/><w:jc w:val="${JC[node.attrs?.textAlign] || 'left'}"/>${extra}</w:pPr>${(node.content || []).map((n) => run(n, look)).join('') || `<w:r>${runProps([], look)}</w:r>`}</w:p>`;

  async function picture(node) {
    const natural = await sizeOf(node.attrs.src);
    const name = natural && addMedia(node.attrs.src);
    if (!name) return '';
    const w = Math.min(node.attrs.width || natural.width, roomPx);
    const [cx, cy] = [Math.round(w * EMU), Math.round(((w * natural.height) / natural.width) * EMU)];
    const rel = addRel('image', `media/${name}`);
    return `<w:p><w:pPr><w:spacing w:before="0" w:after="160"/><w:jc w:val="${JC[node.attrs.align] || 'left'}"/></w:pPr><w:r><w:drawing><wp:inline ${WP} distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${7000 + count}" name="Picture ${count}" descr="${esc(node.attrs.alt)}"/>${graphic(rel, 7000 + count, cx, cy)}</wp:inline></w:drawing></w:r></w:p>`;
  }

  async function table(node, room) {
    const rows = node.content || [];
    const plain = node.attrs?.look === 'plain';
    const first = (rows[0]?.content || []).flatMap((c) => Array.from({ length: c.attrs?.colspan || 1 }, (_, i) => c.attrs?.colwidth?.[i] || 0));
    const known = first.filter(Boolean);
    const each = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 100;
    const wide = first.map((v) => v || each);
    const total = wide.reduce((a, b) => a + b, 0) || 1;
    const cols = wide.map((v) => Math.round((v / total) * room));
    const line = (side) => `<w:${side} w:val="${plain ? 'nil' : 'single'}"${plain ? '' : ' w:sz="4" w:space="0" w:color="C9CFCC"'}/>`;
    const down = []; // cells that go on in the next rows, by column
    let xml = '';
    for (const row of rows) {
      let col = 0;
      let cells = '';
      const goOn = () => {
        while (down[col]?.rows > 0) {
          const { span } = down[col];
          down[col].rows -= 1;
          cells += `<w:tc><w:tcPr><w:tcW w:w="${cols.slice(col, col + span).reduce((a, b) => a + b, 0)}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:vMerge/></w:tcPr><w:p/></w:tc>`;
          col += span;
        }
      };
      for (const c of row.content || []) {
        goOn();
        const span = c.attrs?.colspan || 1;
        const high = c.attrs?.rowspan || 1;
        const fill = hex(c.attrs?.background) || (c.type === 'tableHeader' ? 'F1F4F3' : null);
        const w = cols.slice(col, col + span).reduce((a, b) => a + b, 0);
        const inside = await blocks(c.content || [], { cell: true, look: c.type === 'tableHeader' ? { bold: true } : undefined, room: w - 220 });
        cells += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${high > 1 ? '<w:vMerge w:val="restart"/>' : ''}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr>${inside.endsWith('</w:p>') ? inside : `${inside}<w:p/>`}</w:tc>`;
        if (high > 1) down[col] = { rows: high - 1, span };
        col += span;
      }
      goOn();
      xml += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
    }
    const pad = plain ? [0, 160] : [100, 140];
    return `<w:tbl><w:tblPr><w:tblW w:w="${cols.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${plain ? '' : `<w:tblInd w:w="0" w:type="dxa"/>`}<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(line).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${pad[0]}" w:type="dxa"/><w:left w:w="${plain ? 0 : pad[1]}" w:type="dxa"/><w:bottom w:w="${pad[0]}" w:type="dxa"/><w:right w:w="${pad[1]}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map((c) => `<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>${xml}</w:tbl>`;
  }

  async function list(node, depth, room) {
    let id = 9001;
    if (node.type === 'orderedList') {
      lists.push({ start: node.attrs?.start ?? 1, depth });
      id = 9001 + lists.length;
    }
    let xml = '';
    for (const it of node.content || []) {
      let first = true;
      for (const child of it.content || []) {
        if (['bulletList', 'orderedList'].includes(child.type)) xml += await list(child, Math.min(depth + 1, 8), room);
        else if (child.type === 'paragraph') {
          xml += para(child, { after: 3, num: first ? `<w:numPr><w:ilvl w:val="${depth}"/><w:numId w:val="${id}"/></w:numPr>` : '', indent: `<w:ind w:left="${440 * (depth + 1)}" w:hanging="${first ? 440 : 0}"/>` });
          first = false;
        } else xml += await blocks([child], { room });
      }
    }
    return xml;
  }

  // The last line of a list keeps the usual distance to what follows.
  const endList = (xml) => {
    const at = xml.lastIndexOf('w:after="60"');
    return at < 0 ? xml : `${xml.slice(0, at)}w:after="160"${xml.slice(at + 12)}`;
  };

  async function blocks(nodes, { cell = false, look, room }) {
    let xml = '';
    for (const node of nodes) {
      const next = nodes[nodes.indexOf(node) + 1];
      if (node.type === 'paragraph') xml += para(node, { after: cell ? 0 : 8, look });
      else if (node.type === 'heading') {
        const [size, before, after] = HEADINGS[node.attrs?.level] || HEADINGS[3];
        xml += para(node, { look: { size, bold: true }, before, after, keep: '<w:keepNext/>', extra: `<w:outlineLvl w:val="${(node.attrs?.level || 3) - 1}"/>` });
      } else if (['bulletList', 'orderedList'].includes(node.type)) xml += endList(await list(node, 0, room));
      // Word glues two tables together without something between them.
      else if (node.type === 'table') xml += `${await table(node, room)}${!cell || next ? '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="200" w:lineRule="exact"/></w:pPr></w:p>' : ''}`;
      else if (node.type === 'image') xml += await picture(node);
      else if (node.type === 'pageBreak') xml += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>';
      else if (node.type === 'horizontalRule') xml += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="C9CFCC"/></w:pBdr><w:spacing w:before="0" w:after="160"/></w:pPr></w:p>';
      else if (node.type === 'blockquote') xml += (await blocks(node.content || [], { look: { color: '454950' }, room })).replace(/(<w:spacing [^>]*\/>)(<w:contextualSpacing)/g, '$1<w:ind w:left="360"/>$2');
      else if (node.type === 'fieldBlock') xml += para({ content: [{ type: 'field', attrs: node.attrs }] });
    }
    return xml;
  }

  const body = await blocks(content.content || [], { room: Math.round((width - m.left - m.right) * TWIP) });

  // ── Lists ──────────────────────────────────────────────────────────────────
  const level = (i, kind) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${kind === 'bullet' ? 'bullet' : ['decimal', 'lowerLetter', 'lowerRoman'][i % 3]}"/><w:lvlText w:val="${kind === 'bullet' ? ['\u2022', '\u25E6', '\u25AA'][i % 3] : `%${i + 1}.`}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${440 * (i + 1)}" w:hanging="440"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:hint="default"/><w:b w:val="0"/><w:sz w:val="22"/></w:rPr></w:lvl>`;
  const abstract = (id, kind) => `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="hybridMultilevel"/>${Array.from({ length: 9 }, (_, i) => level(i, kind)).join('')}</w:abstractNum>`;
  const kinds = abstract(9001, 'bullet') + abstract(9002, 'number');
  const nums = `<w:num w:numId="9001"><w:abstractNumId w:val="9001"/></w:num>${lists.map((l, i) => `<w:num w:numId="${9002 + i}"><w:abstractNumId w:val="9002"/><w:lvlOverride w:ilvl="${l.depth}"><w:startOverride w:val="${l.start}"/></w:lvlOverride></w:num>`).join('')}`;
  let numbering = await read('word/numbering.xml');
  if (numbering && /<\/w:numbering>/.test(numbering)) {
    // The order inside the file matters: first the kinds of lists, then the lists.
    const at = numbering.search(/<w:num /);
    numbering = at < 0 ? numbering.replace('</w:numbering>', `${kinds}</w:numbering>`) : numbering.slice(0, at) + kinds + numbering.slice(at);
    const last = numbering.lastIndexOf('</w:num>');
    const end = last < 0 ? numbering.indexOf('</w:numbering>') : last + 8;
    numbering = numbering.slice(0, end) + nums + numbering.slice(end);
  } else {
    if (!numbering) {
      addRel('numbering', 'numbering.xml');
      addPart('/word/numbering.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml');
    }
    numbering = `${XML}<w:numbering ${W}>${kinds}${nums}</w:numbering>`;
  }
  zip.file('word/numbering.xml', numbering);

  // ── The page ───────────────────────────────────────────────────────────────
  const twips = (v) => Math.round(v * TWIP);
  let section;
  if (word) {
    const found = main.match(/<w:sectPr[\s>][\s\S]*?<\/w:sectPr>/g) || [];
    section = [...found].reverse().find((s) => s.includes('headerReference') || s.includes('footerReference')) || found[found.length - 1] || '<w:sectPr></w:sectPr>';
    section = section.replace(/<w:pgMar [^>]*>/, (tag) => Object.entries({ top: m.top, right: m.right, bottom: m.bottom, left: m.left }).reduce((t, [k, v]) => t.replace(new RegExp(`w:${k}="-?[\\d.]+"`), `w:${k}="${twips(v)}"`), tag));
  } else {
    let heads = '';
    if (paper.first) {
      const cx = Math.round(width * 36000);
      const cy = Math.round(height * 36000);
      const header = (kind, src) => {
        const name = addMedia(src);
        if (!name) return;
        const part = `header-${kind}.xml`;
        zip.file(`word/${part}`, `${XML}<w:hdr ${W}><w:p><w:r><w:drawing><wp:anchor ${WP} distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:wrapNone/><wp:docPr id="${8000 + count}" name="Letterhead"/>${graphic('rId1', 8000 + count, cx, cy)}</wp:anchor></w:drawing></w:r></w:p></w:hdr>`);
        zip.file(`word/_rels/${part}.rels`, `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/image" Target="media/${name}"/></Relationships>`);
        addPart(`/word/${part}`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml');
        heads += `<w:headerReference w:type="${kind}" r:id="${addRel('header', part)}"/>`;
      };
      header('default', paper.next || paper.first);
      if (paper.next) header('first', paper.first);
    }
    section = `<w:sectPr>${heads}<w:pgSz w:w="${twips(width)}" w:h="${twips(height)}"/><w:pgMar w:top="${twips(m.top)}" w:right="${twips(m.right)}" w:bottom="${twips(m.bottom)}" w:left="${twips(m.left)}" w:header="0" w:footer="0" w:gutter="0"/>${paper.next ? '<w:titlePg/>' : ''}</w:sectPr>`;
  }
  const from = main.indexOf('>', main.indexOf('<w:body')) + 1;
  zip.file('word/document.xml', main.slice(0, from) + body + section + main.slice(main.lastIndexOf('</w:body>')));
  zip.file('word/_rels/document.xml.rels', rels);
  zip.file('[Content_Types].xml', types);
  return zip.generateAsync({ type: output, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}
