// The words of a file, read in the browser. The file itself goes nowhere.
import { typeOf } from './files';

export const READS = '.pdf,.docx,.txt,.csv,.md';
const MOST = 15 * 1024 * 1024;
const PAGES = 40;

async function ofPdf(file) {
  const { openPdf } = await import('./read');
  const pdf = await openPdf(await file.arrayBuffer()).catch((err) => { throw new Error(err?.name === 'PasswordException' ? 'This PDF has a password. Save it without one and try again.' : 'This PDF could not be read.'); });
  try {
    const pages = [];
    for (let n = 1; n <= Math.min(pdf.numPages, PAGES); n += 1) {
      const { items } = await (await pdf.getPage(n)).getTextContent(); // eslint-disable-line no-await-in-loop
      let y = null;
      // Pieces at the same height are one line, such as a label and its amount.
      pages.push(items.map((i) => {
        const at = i.transform?.[5];
        const start = y === null ? '' : Math.abs(at - y) > 3 ? '\n' : ' ';
        if (i.str.trim()) y = at;
        return i.str.trim() ? start + i.str : '';
      }).join(''));
    }
    return pages.join('\n\n');
  } finally {
    pdf.destroy();
  }
}

export async function fileText(file) {
  const type = typeOf(file.name);
  if (file.size > MOST) throw new Error('The file can be at most 15 MB.');
  if (!READS.split(',').includes(`.${type}`)) throw new Error('Choose a PDF, a Word file (.docx) or a text file. Pictures cannot be read.');
  let text;
  if (type === 'pdf') text = await ofPdf(file);
  else if (type === 'docx') {
    const mammoth = await import('mammoth/mammoth.browser');
    text = (await (mammoth.default || mammoth).extractRawText({ arrayBuffer: await file.arrayBuffer() }).catch(() => { throw new Error('This Word file could not be read. Save it again as .docx and try once more.'); })).value;
  } else text = await file.text();
  text = text.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 3) throw new Error('There are no words in this file. A scan or a photo cannot be read, so paste or type the text.');
  return text;
}
